const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
const core=require('../modular-core');

function run(seed,length,count=4,drums=true,Planner=core.PulseStudyEnsemble,step=.2) {
  const e=new Planner({seed,tone:121,now:0});
  for(let i=0;i<count;i++) e.join('w'+i,{seed:81+i*136,length,now:0});
  if(drums)e.join('d',{role:'drummer',seed:91,length,level:1,now:0});
  const recipe=e.exportRecipe();
  for(let i=0;i*step<920 && e.members.size;i++) e.plan(i*step);
  return {e,recipe,score:core.validateScore(e.snapshot(920))};
}

function checkRamp(e) {
  const w=e.drumWindows.at(-1);
  const bars=w.barPlans.filter(p=>p.rampBar!==undefined);
  assert.equal(bars.length,16);
  const beat=60/w.bpm;
  for(const [kind,total,slope,offset] of [['kick',48,-.5,0],['hat',96,1,.5]]) {
    const times=e.events.filter(x=>x.notes[0].kind===kind).map(x=>(x.at-e.rhythmShiftAt)/beat)
      .filter(t=>t>=-1e-7 && t<64-1e-7);
    assert.equal(times.length,total,'seed '+e.seed+' '+kind);
    times.forEach((t,i)=>assert.ok(Math.abs(t+slope*t*t/128-i-offset)<1e-6));
  }
}

for(const length of ['short','long']) {
  test(length+' keeps the pitched score and crosses two continuous pulses over sixteen bars',()=>{
    for(const [seed,count] of [[42,4],[0,1],[5,8]]) {
      const {e,score}=run(seed,length,count);
      checkRamp(e);
      const prior=run(seed,length,count,true,core.FreeStudyEnsemble).score;
      const lines=s=>s.events.filter(x=>x.notes[0].freq).map(x=>{
        const n=structuredClone(x.notes[0]);
        if(n.kind==='bell') n.production.bellProfile=0;
        return [x.time,x.seed,n];
      });
      assert.deepEqual(lines(score),lines(prior));
      assert.ok(score.events.filter(x=>x.notes[0].kind==='bell').every(x=>x.notes[0].production.bellProfile===0));
      assert.ok(score.events.some(x=>x.hatResidue));
    }
  });
  test(length+' live and offline plans agree, including without a drummer',()=>{
    for(const drums of [true,false]){
      const {recipe,score}=run(42,length,4,drums);
      assert.equal(score.version,61);
      let result;
      const scope={OpenModular:core,importScripts(){},self:{postMessage(r){result=r;}}};
      vm.runInNewContext(fs.readFileSync(require.resolve('../modular-export-worker'),'utf8'),scope);
      scope.self.onmessage({data:recipe});
      assert.ok(result.score,result.error);
      assert.deepEqual(structuredClone(result.score),score);
      assert.deepEqual(run(42,length,4,drums,core.PulseStudyEnsemble,.1).score,score);
    }
  });
}

test('the first Long groove breathes at phrase endings, with the previous take still reproducible',()=>{
  const {e}=run(42,'long');
  const w=e.drumWindows[0];
  for(const p of w.barPlans.filter(p=>p.bar%16===15)){
    assert.equal(p.kickSteps.length,0);
    assert.equal(p.dryHatSteps.length,0);
  }
  const previous=run(42,'long',4,true,core.FreeStudyEnsemble).score;
  // Keep the true format header and ignore sub-sample pow differences between V8 releases.
  const stable=JSON.stringify(previous,(_,v)=>typeof v==='number'?Number(v.toFixed(7)):v);
  const hash=require('node:crypto').createHash('sha256').update(stable).digest('hex');
  assert.equal(hash,'07deddc67d33f698d97d5e01f80afc3a3240429880e2b3e48f966e4788739f64');
});
