const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),core=require('../modular-core');
function run(seed,length,{Planner=core.BassReturnStudyEnsemble,count=4,tone=121,drums=true,step=.2}={}){
 const e=new Planner({seed,tone,now:0});
 for(let i=0;i<count;i++)e.join('w'+i,{seed:81+i*136,length,now:0});
 if(drums)e.join('d',{seed:91,role:'drummer',level:1,length,now:0});
 const recipe=e.exportRecipe();
 for(let i=0;i*step<1000&&e.members.size;i++)e.plan(i*step);
 return {e,recipe,score:core.validateScore(e.snapshot(1000))};
}
const musical=events=>events.map(({id,spectralMotion,...e})=>e);
for(const length of ['short','long'])test(length+' holds only the bass through the linear turn and two stable bars',()=>{
 const {score,e,recipe}=run(42,length),prior=run(42,length,{Planner:core.PulseStudyEnsemble});
 const oldClearing=run(42,length,{Planner:core.ClearingStudyEnsemble});
 const gap=e.drumWindows.at(-1).bassBreak,origin=e.events[0].at,bar=240/e.drumWindows.at(-1).bpm;
 const start=gap.start-origin,resume=gap.resume-origin;
 const returned=score.events.find(e=>e.bassReturn);
 assert.equal(score.version,64);assert.equal(recipe.planner,'bass-return-study');
 assert.ok(Math.abs(resume-start-18*bar)<1e-7);
 assert.ok(Math.abs(returned.time-resume)<1e-7);
 assert.ok(!score.events.some(e=>e.notes[0].kind==='pitch-rest'||e.softOpenToll));
 assert.ok(!score.events.some(e=>e.notes[0].kind==='bass'&&e.time>=start-1e-7&&e.time<resume-1e-7));
 const organs=s=>musical(s.events.filter(e=>e.notes[0].kind==='organ'));
 assert.deepEqual(organs(score),organs(prior.score),'upper chord pitches, voicing, levels, tails and timing remain intact');
 const bells=score.events.filter(e=>e.notes[0].kind==='bell'),oldBells=prior.score.events.filter(e=>e.notes[0].kind==='bell');
 assert.deepEqual(bells.map(e=>[e.time,e.notes[0].freq]),oldBells.map(e=>[e.time,e.notes[0].freq]));
 for(let i=0;i<bells.length;i++){
  const quiet=bells[i].time>=start-1e-7&&bells[i].time<resume-1e-7;
  assert.equal(bells[i].notes[0].volume,oldBells[i].notes[0].volume*(quiet?.7:1));
 }
 const source=prior.score.events.filter(e=>e.notes[0].kind==='bass'&&e.time<=resume+1e-7).at(-1);
 assert.equal(returned.notes[0].freq,source.notes[0].freq);
 assert.equal(returned.notes[0].volume,source.notes[0].volume);
 assert.equal(returned.notes[0].envelope.attack,source.notes[0].envelope.attack);
 assert.ok(returned.notes[0].duration<=source.notes[0].duration);
 assert.deepEqual(musical(score.events.filter(e=>e.notes[0].kind==='bass'&&e.time<start)),musical(prior.score.events.filter(e=>e.notes[0].kind==='bass'&&e.time<start)),'previous bass voices decay on their original envelopes');
 const drums=s=>musical(s.events.filter(e=>['kick','hat','snare','kit-level','kit-stop'].includes(e.notes[0].kind)));
 assert.deepEqual(drums(score),drums(oldClearing.score),'linear rates, micro-variation, post-turn pocket and ending are unchanged');
 assert.deepEqual(run(42,length,{step:.1}).score,score);
 let result;const scope={OpenModular:core,importScripts(){},self:{postMessage:r=>result=r}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../modular-export-worker'),'utf8'),scope);scope.self.onmessage({data:recipe});
 assert.ifError(result.error);assert.deepEqual(JSON.parse(JSON.stringify(result.score)),score);
 assert.throws(()=>core.validateScore({...score,version:63}));
 assert.throws(()=>core.validateScore({...score,events:score.events.map(e=>e===returned?{...e,bassReturn:false}:e)}));
});
test('bass return is ordinary across seeds, roots and rosters, including solo and no-drummer playback',()=>{
 for(const length of ['short','long'])for(const [seed,tone,count] of [[0,110,1],[7,160,4],[19,200,8],[3,121,4],[4,121,5],[11,121,4],[21,121,6]]){
  const {score,e}=run(seed,length,{tone,count});
  const gap=e.drumWindows.at(-1).bassBreak,origin=e.events[0].at;
  assert.ok(!score.events.some(e=>e.notes[0].kind==='bass'&&e.time>=gap.start-origin-1e-7&&e.time<gap.resume-origin-1e-7));
  if(count>1){const returned=score.events.find(e=>e.bassReturn);assert.ok(returned,`${seed} ${length} return`);assert.ok(Math.abs(returned.time-(gap.resume-origin))<1e-7);}
  else assert.ok(!score.events.some(e=>e.notes[0].kind==='bass'),'solo does not acquire a bass instrument');
 }
 for(const length of ['short','long']){
  const score=run(42,length,{drums:false}).score,prior=run(42,length,{drums:false,Planner:core.PulseStudyEnsemble}).score;
  assert.deepEqual({...score,version:prior.version},prior);
 }
});
