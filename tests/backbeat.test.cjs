const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
const core=require('../modular-core');

function run(seed,length,count=4,drums=true,Planner=core.BackbeatStudyEnsemble,step=.2) {
  const e=new Planner({seed,tone:121,now:0});
  for(let i=0;i<count;i++) e.join('w'+i,{seed:81+i*136,length,now:0});
  if(drums)e.join('d',{role:'drummer',seed:91,length,level:1,now:0});
  const recipe=e.exportRecipe();
  for(let i=0;i*step<920 && e.members.size;i++) e.plan(i*step);
  return {e,recipe,score:core.validateScore(e.snapshot(920))};
}

for(const length of ['short','long']){
  test(length+' adds a dry backbeat and swing only after the unaltered tempo ramp',()=>{
    const {e,score}=run(42,length);
    const old=run(42,length,4,true,core.PulseStudyEnsemble);
    const w=e.drumWindows.at(-1), beat=60/w.bpm;
    const bars=w.barPlans.filter(p=>p.backbeatBar!==undefined);
    assert.equal(bars[0].bar,w.barPlans.find(p=>p.rampBar===15).bar+1);
    assert.ok(bars.length>=16);
    const beginning=a=>a.events.filter(x=>x.at<bars[0].at-1e-7);
    assert.deepEqual(beginning(e),beginning(old.e));
    const pitched=s=>s.events.filter(x=>x.notes[0].freq).map(({id,spectralMotion,...rest})=>rest);
    assert.deepEqual(pitched(score),pitched(old.score));
    const rounded=a=>a.map(x=>Math.round(100*x)/100);
    for(const p of bars.slice(0,7)) assert.deepEqual(rounded(p.snareSteps),[3]);
    assert.deepEqual(bars[7].snareSteps,[]);
    assert.deepEqual(rounded(bars[8].snareSteps),[1,3]);
    assert.deepEqual(rounded(bars[10].snareSteps),[1,2.75,3]);
    assert.deepEqual(bars[15].kickSteps,[]);
    assert.ok(bars[0].swing>=.54 && bars[0].swing<=.56);
    const firstHat=bars[0].dryHatSteps[0];
    assert.ok(Math.abs(firstHat-.5*bars[0].swing)<1e-7);
    const hits=e.events.filter(x=>x.notes[0].kind==='snare'&&x.at>=bars[10].at&&x.at<bars[10].at+4*beat);
    assert.ok(hits[1].notes[0].velocity<hits[0].notes[0].velocity);
    assert.ok(hits[0].notes[0].velocity<hits[2].notes[0].velocity);
    assert.ok(hits.every(x=>x.snarePickup));
    const residue=score.events.find(x=>x.hatResidue);
    assert.ok(residue && !score.events.some(x=>x.time>=residue.time && x.notes[0].kind==='snare'));
  });
  test(length+' backbeat recipe agrees with live and export timing, including without drums',()=>{
    for(const drums of [true,false]){
      const {score,recipe}=run(42,length,4,drums);
      assert.equal(score.version,62);
      assert.deepEqual(run(42,length,4,drums,core.BackbeatStudyEnsemble,.1).score,score);
      let result;
      const scope={OpenModular:core,importScripts(){},self:{postMessage(r){result=r;}}};
      vm.runInNewContext(fs.readFileSync(require.resolve('../modular-export-worker'),'utf8'),scope);
      scope.self.onmessage({data:recipe});
      assert.ok(result.score,result.error);
      assert.deepEqual(structuredClone(result.score),score);
      if(!drums) assert.deepEqual({...score,version:61},run(42,length,4,false,core.PulseStudyEnsemble).score);
    }
  });
}
