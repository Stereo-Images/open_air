const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const core=require('../modular-core');
function generate(recipe){let result;const scope={OpenModular:core,importScripts(){},self:{postMessage(x){result=x}}};vm.runInNewContext(fs.readFileSync(require.resolve('../modular-export-worker.js'),'utf8'),scope);scope.self.onmessage({data:recipe});assert.ok(result.score,result.error);return result.score;}
for (const length of ['short', 'long']) test(length + ' drum mix travels with the recipe without changing the score', () => {
  const Planner = length === 'short' ? core.ArrivalStudyEnsemble : core.ConnectedStudyEnsemble;
  const e = new Planner({seed:42,tone:121,now:0,arrangement:'layered-ah'});
  for (const [id,seed] of [['w0',81],['w1',217]]) e.join(id,{seed,length,now:0});
  e.join('d',{role:'drummer',seed:91,length,level:1,now:0});
  const recipe = e.exportRecipe(), old = JSON.parse(JSON.stringify(generate(recipe)));
  assert.ok(!('drumMix' in old));
  const current = JSON.parse(JSON.stringify(generate({...recipe,drumMix:core.DRUM_MIX})));
  assert.deepEqual(current, {...old,drumMix:2});
  const prior = JSON.parse(JSON.stringify(generate({...recipe,drumMix:1})));
  assert.deepEqual(prior, {...old,drumMix:1});
  assert.deepEqual(core.validateScore(prior),prior);
  assert.deepEqual(core.validateScore(current), current);
  assert.throws(() => core.validateScore({...current,drumMix:3}), /drum mix/);
});

for(const length of ['short','long','infinite']) test(`full ${length} export continues beyond capture time and repeats exactly`,()=>{
 const e=new core.Ensemble({seed:42,tone:121,now:0});
 for(let i=0;i<4;i++)e.join('w'+i,{seed:81+i*136,length,now:i});
 for(let i=0;i<150;i++)e.plan(i/5);
 const before=JSON.stringify(e.snapshot(30));const recipe=e.exportRecipe();
 const score=generate(recipe);assert.ok(score.events.some(n=>n.time>60));
 assert.equal(JSON.stringify(generate(recipe)),JSON.stringify(score));
 assert.equal(JSON.stringify(e.snapshot(30)),before);
 assert.ok(score.events.at(-1).time<=1800);
 assert.equal(score.events.at(-1).ending,true);

 if(length==='infinite') {
  for(let minute=0;minute<29;minute++)
   assert.ok(score.events.some(e=>e.time>=minute*60 && e.time<(minute+1)*60), `no entries in minute ${minute+1}`);
  assert.ok(score.events.some(e=>e.time+Math.max(...e.notes.map(n=>n.duration))>=1740), 'final notes sustain through the full performance');
 }
 for(const id of [...e.members.keys()])e.leave(id,30);
 assert.deepEqual(e.exportRecipe(),recipe);
});

for (const length of ['short', 'long']) test(length + ' bass trim follows the settled half-time bars in live and exported scores', () => {
  const Planner = length === 'short' ? core.ArrivalStudyEnsemble : core.ConnectedStudyEnsemble;
  const study = new Planner({ seed: 42, tone: 121, now: 0, arrangement: 'recorded-ah', halfTimeBass: true });
  for (let i = 0; i < 4; i++) study.join('w' + i, { seed: 81 + 136*i, length, now: 0 });
  study.join('d', { role: 'drummer', seed: 91, length, level: 1, now: 0 });
  const recipe = { ...study.exportRecipe(), drumMix: core.DRUM_MIX };
  assert.equal(recipe.halfTimeBass, true);
  const muted = generate({ ...recipe, drummer: null });
  assert.ok(!muted.events.some(e => e.notes[0].halfTimeBass));
  for (let i = 0; i < 4600 && study.members.size; i++) study.plan(i/5);
  const score = core.validateScore({ ...study.snapshot(920), drumMix: core.DRUM_MIX });
  assert.deepEqual(score, JSON.parse(JSON.stringify(generate(recipe))));
  const bars = score.events.filter(e => e.notes[0].halfTimeBass);
  const w = study.drumWindows.at(-1), beat = 60 / w.bpm;
  const start = length === 'short' ? w.halfTimeAt : study.rhythmShiftAt + 64 * beat;
  const end = length === 'short' ? w.end : w.barPlans.find(p => p.at > start && p.kickSteps.length < 2).at;
  assert.ok(Math.abs(bars[0].time + study.events[0].at - start) < 1e-6);
  assert.ok(Math.abs(bars.at(-1).time + study.events[0].at + 4 * beat - end) < 1e-6);
  const oldRecipe = { ...recipe };
  delete oldRecipe.halfTimeBass;
  const legacy = JSON.parse(JSON.stringify(generate(oldRecipe)));
  for (const event of bars) delete event.notes[0].halfTimeBass;
  assert.deepEqual(legacy, score);
  bars[0].notes[0].halfTimeBass = 2;
  assert.throws(() => core.validateScore(score), /supported Open Air score/);
});
