const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),core=require('../modular-core');
function run(seed,length,{Planner=core.ClearingStudyEnsemble,drums=true,step=.2,tone=121}={}) {
 const e=new Planner({seed,tone,now:0});
 for(let i=0;i<4;i++)e.join('w'+i,{seed:81+i*136,length,now:0});
 if(drums)e.join('d',{seed:91,role:'drummer',level:1,length,now:0});
 const recipe=e.exportRecipe();
 for(let i=0;i*step<1000&&e.members.size;i++)e.plan(i*step);
 return {e,recipe,score:core.validateScore(e.snapshot(1000))};
}
for(const length of ['short','long'])test(length+' clearing preserves the linear pulse and returns the current chord before its melody',()=>{
 const {e,score,recipe}=run(42,length),old=run(42,length,{Planner:core.PulseStudyEnsemble});
 const rest=score.events.find(e=>e.notes[0].kind==='pitch-rest');
 const end=rest.time+rest.notes[0].duration,w=e.drumWindows.at(-1),beat=60/w.bpm;
 assert.equal(score.version,63);assert.equal(recipe.planner,'clearing-study');
 assert.equal(rest.notes[0].duration,32*beat);assert.equal(rest.notes[0].fade,8*beat);
 assert.ok(!score.events.some(e=>e.softOpenToll));
 const pitched=score.events.filter(e=>e.notes[0].freq);
 assert.ok(!pitched.some(e=>e.time>=rest.time-1e-7&&e.time<end-1e-7));
 assert.ok(pitched.some(e=>e.notes[0].kind==='organ'&&Math.abs(e.time-end)<1e-7));
 const bell=pitched.find(e=>e.notes[0].kind==='bell'&&e.time>=end-1e-7);
 assert.ok(Math.abs(bell.time-end-beat)<1e-7);
 const source=old.score.events.filter(e=>e.notes[0].freq&&e.time<=end+1e-7).at(-1);
 const original=old.score.events.filter(e=>e.notes[0].freq&&Math.abs(e.time-source.time)<1e-7);
 const returned=pitched.filter(e=>e.time>=end-1e-7&&e.time<=end+beat+1e-7);
 assert.deepEqual(returned.map(e=>[e.notes[0].kind,e.notes[0].freq]).sort(),original.map(e=>[e.notes[0].kind,e.notes[0].freq]).sort());
 const ramp=w.barPlans.filter(p=>p.rampBar!==undefined),origin=e.events[0].at;
 assert.equal(ramp.length,16);
 const pulse=s=>s.events.filter(e=>['kick','hat'].includes(e.notes[0].kind)&&e.time>=ramp[0].at-origin-1e-7&&e.time<end-1e-7);
 const hits=pulse(score),prior=pulse(old.score);
 assert.deepEqual(hits.map(e=>[e.time,e.notes[0].kind]),prior.map(e=>[e.time,e.notes[0].kind]));
 const exposed=hits.filter(e=>e.time>=rest.time);
 assert.ok(exposed.length>50);
 for(const hit of exposed){
  const n=hit.notes[0],p=prior.find(e=>e.time===hit.time&&e.notes[0].kind===n.kind).notes[0];
  assert.ok(Math.abs(n.velocity/p.velocity-1)<.1);
  assert.ok(Math.abs(n.duration/p.duration-1)<.061);
 }
 const ghosts=score.events.filter(e=>e.notes[0].kind==='snare'&&e.time>=rest.time&&e.time<end);
 assert.ok(ghosts.filter(e=>e.snarePickup&&e.notes[0].windowGain===.5).length>=6);
 assert.deepEqual(run(42,length,{step:.1}).score,score);
 let result;const scope={OpenModular:core,importScripts(){},self:{postMessage:r=>result=r}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../modular-export-worker'),'utf8'),scope);
 scope.self.onmessage({data:recipe});assert.ifError(result.error);
 assert.deepEqual(JSON.parse(JSON.stringify(result.score)),score);
 assert.throws(()=>core.validateScore({...score,version:62}));
 assert.throws(()=>core.validateScore({...score,events:score.events.map(e=>e===rest?{...e,notes:[{...e.notes[0],fade:1}]}:e)}));
});
test('clearing is ordinary seeded behavior across routes and tempos; without drums the harmony is unchanged',()=>{
 for(const length of ['short','long'])for(const seed of [1,7,19,42,73,135]){
  const {score,e}=run(seed,length,{tone:seed%2?110:121});
  const rest=score.events.find(e=>e.notes[0].kind==='pitch-rest');assert.ok(rest,`${seed} ${length}`);
  const end=rest.time+rest.notes[0].duration,beat=60/e.drumWindows.at(-1).bpm;
  const pitched=score.events.filter(e=>e.notes[0].freq);
  assert.ok(!pitched.some(e=>e.time>=rest.time-1e-7&&e.time<end-1e-7),`${seed} ${length}: no attacks in clearing`);
  assert.ok(pitched.some(e=>e.notes[0].kind==='organ'&&Math.abs(e.time-end)<1e-7),`${seed} ${length}: organ downbeat`);
  assert.ok(pitched.some(e=>e.notes[0].kind==='bell'&&Math.abs(e.time-end-beat)<1e-7),`${seed} ${length}: bell follows`);
 }
 for(const length of ['short','long']){
  const score=run(42,length,{drums:false}).score,old=run(42,length,{drums:false,Planner:core.PulseStudyEnsemble}).score;
  assert.deepEqual({...score,version:old.version},old);
 }
});
