const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const core = require('../modular-core');

function run({length, seed=42, tone=121, count=4, drums=true, arrangement='choir', step=.2}) {
  const Planner = arrangement==='original' ? core.PulseStudyEnsemble : core.SingingStudyEnsemble;
  const ensemble = new Planner({seed, tone, now:0, arrangement});
  for (let i=0;i<count;i++) ensemble.join('w'+i, {length,seed:81+i*136,now:0});
  if (drums) ensemble.join('d', {role:'drummer',seed:91,length,level:1,now:0});
  const recipe=ensemble.exportRecipe(), dispatch=[];
  for (let i=0;i*step<920 && ensemble.members.size;i++) {
    const now=i*step;
    for (const event of ensemble.plan(now).events) {
      assert.ok(event.at>now+.025 && event.at<now+5);
      dispatch.push(structuredClone(event));
    }
  }
  dispatch.sort((a,b)=>a.at-b.at || a.id-b.id);
  assert.deepEqual(ensemble.events,dispatch,'no change to any already dispatched event');
  return {ensemble,recipe,score:core.validateScore(ensemble.snapshot(920))};
}

function offline(recipe) {
  let result;
  const context={OpenModular:core,importScripts(){},self:{postMessage:r=>{result=r;}}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../modular-export-worker'),'utf8'),context);
  context.self.onmessage({data:recipe});
  assert.ok(result.score,result.error);
  return structuredClone(result.score);
}
const eventsOf = (score,kind)=>score.events.filter(e=>e.notes[0].kind===kind);
const rhythm = score=>score.events.filter(e=>!e.notes[0].freq || e.notes[0].kind==='bass')
  .map(({id,...event})=>event);

for (const length of ['short','long']) {
  test(length+' preserves the free opening, bass, drum events and both live/export paths',()=>{
    const original=run({length,arrangement:'original'});
    const melody=run({length,arrangement:'melody'});
    const choir=run({length,arrangement:'choir'});
    const before = original.ensemble.formLog[1].actualStart-original.ensemble.events[0].at;
    const opening = score=>score.events.filter(e=>e.time<before);
    assert.equal(original.score.version,61);
    for(const take of [melody,choir]) {
      assert.equal(take.score.version,67);
      assert.deepEqual(take.score,offline(take.recipe));
      assert.deepEqual(opening(take.score),opening(original.score));
      assert.deepEqual(rhythm(take.score),rhythm(original.score));
      assert.deepEqual(take.ensemble.sequenceLog,original.ensemble.sequenceLog);
    }
    const answer=eventsOf(choir.score,'vowel');
    assert.equal(answer.length,1);
    assert.equal(answer[0].notes[0].freq,242);
    assert.ok(Math.abs(answer[0].time-(length==='long'?425.215:98.379))<.01);
    const exposed=choir.ensemble.events.find(e=>e.notes[0].kind==='vowel');
    const w=choir.ensemble.drumWindows.at(-1);
    assert.ok(exposed.at>choir.ensemble.rhythmShiftAt+18*240/w.bpm);
    assert.equal(eventsOf(melody.score,'vowel').length,0);
    const line = score=>score.events.filter(e=>['bell','vowel'].includes(e.notes[0].kind))
      .map(e=>[e.time,e.performer,e.notes[0].freq]);
    assert.deepEqual(line(melody.score),line(choir.score));
    assert.notDeepEqual(line(melody.score),line(original.score));
    const colors = score => score.events.flatMap(e => e.notes.map(n=>n.vowel?.part).filter(Boolean));
    assert.deepEqual(colors(melody.score),[]);
    assert.deepEqual(colors(choir.score),length==='long'?['hint','harmony']:[]);
    const roles=choir.ensemble.studyLine.filter(b=>b.cue);
    assert.ok(roles.find(b=>b.cue==='question' && b.rest));
    assert.equal(roles.filter(b=>b.cue==='return').at(-1).target,12);
  });

  test(length+' is deterministic across harmonic routes, ensembles and drum-free playback',()=>{
    const routes=new Set();
    for (const [seed,count,tone,drums] of [[0,1,110,false],[3,8,200,true],[42,4,121,false],[53,3,161,true]]) {
      const options={seed,count,tone,length,drums};
      const {score,recipe,ensemble}=run(options);
      routes.add(ensemble.route.name);
      assert.equal(eventsOf(score,'vowel').length,1);
      assert.equal(eventsOf(score,'kick').length>0,drums);
      assert.ok(ensemble.studyLine.some(row=>row.cue==='return'));
      assert.deepEqual(score,offline(recipe));
      assert.deepEqual(score,run({...options,step:.1}).score);
    }
    assert.equal(routes.size,3);
  });
}

test('imported vocal events are bounded, limited to this format and safe to revalidate',()=>{
  const {score}=run({length:'short'});
  const voice=eventsOf(score,'vowel')[0], slice={...score,events:[voice]};
  assert.doesNotThrow(()=>core.validateScore(score));
  assert.throws(()=>core.validateScore({...slice,version:61}));
  assert.throws(()=>core.validateScore({...slice,events:[voice,voice]}));
  for(const patch of [{freq:0},{duration:30},{volume:.6},{change:NaN},{part:'unknown'},{pan:1}]) {
    const e={...voice,notes:[{...voice.notes[0],...patch}]};
    assert.throws(()=>core.validateScore({...slice,events:[e]}));
  }
});
