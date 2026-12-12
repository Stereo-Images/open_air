const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
const core=require('../modular-core');
function perform(seed,length='long',drummer=true,step=.2,Planner=core.ResidueStudyEnsemble){
 const e=new Planner({seed,tone:121,now:0});
 for(let i=0;i<4;i++)e.join('w'+i,{seed:81+i*136,length,now:0});
 if(drummer)e.join('d',{role:'drummer',seed:91,length,level:1,now:0});
 const recipe=e.exportRecipe();
 for(let i=0;i*step<920&&e.members.size;i++)e.plan(i*step);
 return {e,recipe,score:core.validateScore(e.snapshot(920))};
}

const clean=({id,...e})=>e;
test('both endings leave only fading hat echoes before the final pitched tails',()=>{
 for(const seed of [0,3,42,81,217])for(const length of ['short','long']){
  const {e,score}=perform(seed,length),old=perform(seed,length,true,.2,core.RhythmShiftStudyEnsemble).score;
  const pitched=x=>['bell','organ','bass'].includes(x.notes[0].kind);
  assert.deepEqual(score.events.filter(pitched).map(clean),old.events.filter(pitched).map(clean));
  const hats=score.events.filter(x=>x.notes[0].kind==='hat'), residue=hats.filter(x=>x.hatResidue);
  assert.ok(residue.length);
  const lastHat=hats.at(-1),lastKick=score.events.findLast(x=>x.notes[0].kind==='kick');
  assert.ok(lastKick.time<lastHat.time);
  const echoEnd=x=>x.time+x.notes[0].duration+(60/x.notes[0].bpm)*.75*8+.03;
  const finalEcho=Math.max(...hats.map(echoEnd));
  const stop=score.events.findLast(x=>x.notes[0].kind==='kit-stop');
  assert.ok(finalEcho<stop.time,'natural echoes finish before kit-stop');
  for(const kind of ['bell','organ']){
   const final=score.events.findLast(x=>x.notes[0].kind===kind);
   assert.ok(finalEcho<final.time+final.notes[0].duration,'pitched ending outlasts echoes');
  }
  for(const x of hats){
   assert.ok(Math.abs(x.hatShade)<=1);
   const prev=old.events.find(y=>y.time===x.time&&y.notes[0].kind==='hat');
   assert.ok(prev);
   assert.ok(Math.abs(x.notes[0].duration/prev.notes[0].duration-1)<=.03000001);
  }
 }
});
test('residue scores preserve replay, export, polling and drummer-free behavior',()=>{
 const {score,recipe}=perform(42);
 assert.deepEqual(core.validateScore(score),score);
 assert.deepEqual(perform(42,'long',true,.1).score,score);
 const no=perform(42,'short',false).score,old=perform(42,'short',false,.2,core.RhythmShiftStudyEnsemble).score;
 assert.deepEqual({...no,version:57},old);
 let result;const scope={OpenModular:core,importScripts(){},self:{postMessage(r){result=r;}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../modular-export-worker'),'utf8'),scope);
 scope.self.onmessage({data:recipe});assert.ok(result.score,result.error);
 assert.equal(JSON.stringify(result.score),JSON.stringify(score));
 const bad=structuredClone(score);bad.events.find(x=>x.hatShade!==undefined).hatShade=2;
 assert.throws(()=>core.validateScore(bad));
 console.log('Residue hash',require('node:crypto').createHash('sha256').update(JSON.stringify(score)).digest('hex'));
});
