const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
const core=require('../modular-core');
function perform(seed,length='long',drummer=true,step=.2,Planner=core.BellSwellStudyEnsemble){
 const e=new Planner({seed,tone:121,now:0});
 for(let i=0;i<4;i++)e.join('w'+i,{seed:81+i*136,length,now:0});
 if(drummer)e.join('d',{role:'drummer',seed:91,length,level:1,now:0});
 const recipe=e.exportRecipe();
 for(let i=0;i*step<920&&e.members.size;i++)e.plan(i*step);
 return {e,recipe,score:core.validateScore(e.snapshot(920))};
}
test('two exposed passages keep backbeat peaks, original pitches and all drums',()=>{
 for(const seed of [0,3,42])for(const length of ['short','long'])for(const drummer of [true,false]){
  const {e,score}=perform(seed,length,drummer);
  assert.equal(e.swellPassages.size,2);
  const bells=e.events.filter(x=>x.bellSwell);assert.ok(bells.length);
  for(const b of bells){
   const section=e.sectionAt(b.at), w=e.drumWindows.find(w=>w.section===section.index);
   const g=e.beatGrids.findLast(g=>g.at<=b.at+1e-6), beat=60/(w?.bpm??g.bpm), origin=w?.start??g.at;
   for(const p of b.bellSwell.filter(p=>p.level===1)){
    const count=(b.at+p.time-origin)/beat;
    assert.ok(Math.abs(count-Math.round(count))<1e-6);
    assert.equal((Math.round(count)%2+2)%2,1);
   }
   assert.ok(!e.events.some(x=>x.at>=b.at&&x.at<b.at+b.notes[0].duration-1e-6&&['organ','bass'].includes(x.notes[0].kind)));
  }
  const old=perform(seed,length,drummer,.2,core.HatVariationStudyEnsemble).score;
  const clean=({id,bellSwell,...event})=>event;
  const keep=x=>!['organ','bass'].includes(x.notes[0].kind);
  assert.deepEqual(score.events.filter(keep).map(clean),old.events.filter(keep).map(clean));
 }
});
test('swell scores survive validation, polling changes and export worker',()=>{
 const {score,recipe}=perform(42);
 assert.deepEqual(core.validateScore(score),score);
 assert.deepEqual(perform(42,'long',true,.1).score,score);
 let result;const scope={OpenModular:core,importScripts(){},self:{postMessage(r){result=r;}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../modular-export-worker'),'utf8'),scope);
 scope.self.onmessage({data:recipe});assert.ok(result.score,result.error);
 assert.equal(JSON.stringify(result.score),JSON.stringify(score));
 const bad=structuredClone(score);bad.events.find(e=>e.bellSwell).bellSwell[0].level=NaN;
 assert.throws(()=>core.validateScore(bad));
 console.log('Current swell hash',require('node:crypto').createHash('sha256').update(JSON.stringify(score)).digest('hex'));
});
