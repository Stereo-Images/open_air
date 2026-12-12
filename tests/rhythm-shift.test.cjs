const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
const core=require('../modular-core');
function perform(seed,length='long',drummer=true,step=.2,Planner=core.RhythmShiftStudyEnsemble){
 const e=new Planner({seed,tone:121,now:0});
 for(let i=0;i<4;i++)e.join('w'+i,{seed:81+i*136,length,now:0});
 if(drummer)e.join('d',{role:'drummer',seed:91,length,level:1,now:0});
 const recipe=e.exportRecipe();
 for(let i=0;i*step<920&&e.members.size;i++)e.plan(i*step);
 return {e,recipe,score:core.validateScore(e.snapshot(920))};
}

const clean=({id,...e})=>e;
test('both durations shift hats to double time and kicks to half time after midpoint',()=>{
 for(const seed of [0,3,42])for(const length of ['short','long']){
  const {e,score}=perform(seed,length), prior=perform(seed,length,true,.2,core.BellSwellStudyEnsemble);
  assert.ok(e.rhythmShiftAt>=e.origin+e.form.duration*.5);
  const pitched=x=>!['kick','hat'].includes(x.notes[0].kind);
  assert.deepEqual(score.events.filter(pitched).map(clean),prior.score.events.filter(pitched).map(clean));
  assert.deepEqual(e.events.filter(x=>x.at<e.rhythmShiftAt).map(clean),prior.e.events.filter(x=>x.at<e.rhythmShiftAt).map(clean));
  for(const w of e.drumWindows){
   const shifted=w.barPlans.filter(p=>p.rhythmShift && p.at+240/w.bpm<=w.end);if(!shifted.length)continue;
   let oldKicks=[];let kicks=[];
   for(const p of shifted){
    const end=Math.min(w.end,p.at+240/w.bpm);
    const inBar=x=>x.at>=p.at-1e-7&&x.at<end-1e-7;
    const before=prior.e.events.filter(inBar),after=e.events.filter(inBar);
    oldKicks.push(...before.filter(x=>x.notes[0].kind==='kick'));
    kicks.push(...after.filter(x=>x.notes[0].kind==='kick'));
    const hats=before.filter(x=>x.notes[0].kind==='hat');
    const expected=hats.flatMap(x=>[0,1].map(i=>p.at+(x.at-p.at)/2+i*120/w.bpm)).filter(at=>at<end-1e-7).sort((a,b)=>a-b);
    const actual=after.filter(x=>x.notes[0].kind==='hat').map(x=>x.at);
    assert.equal(actual.length,expected.length,JSON.stringify({seed,length,at:p.at,end,actual,expected}));
    actual.forEach((at,i)=>assert.ok(Math.abs(at-expected[i])<1e-6));
   }
   assert.deepEqual(kicks.map(clean),oldKicks.filter((_,i)=>i%2===0).map(clean));
  }
 }
});
test('rhythm shift retains drummer-free scores and reproduces worker export and polling',()=>{
 const no=perform(42,'long',false).score,old=perform(42,'long',false,.2,core.BellSwellStudyEnsemble).score;
 assert.deepEqual({...no,version:56},old);
 const {score,recipe}=perform(42);
 assert.deepEqual(perform(42,'long',true,.1).score,score);
 let result;const scope={OpenModular:core,importScripts(){},self:{postMessage(r){result=r;}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../modular-export-worker'),'utf8'),scope);
 scope.self.onmessage({data:recipe});assert.ok(result.score,result.error);
 assert.equal(JSON.stringify(result.score),JSON.stringify(score));
 console.log('Rhythm hash',require('node:crypto').createHash('sha256').update(JSON.stringify(score)).digest('hex'));
});
