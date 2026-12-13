const {test} = require('node:test');
const assert = require('node:assert/strict');
const core = require('../modular-core');
const fs = require('node:fs'), vm = require('node:vm');

function run(seed, tone, length, count, drummer, step=.2, Planner=core.FreeStudyEnsemble) {
  const ensemble = new Planner({seed,tone,now:0});
  for(let i=0;i<count;i++) ensemble.join('w'+i,{seed:81+i*136,length,now:0});
  if(drummer) ensemble.join('d',{role:'drummer',seed:91,length,level:1,now:0});
  const recipe=ensemble.exportRecipe();
  for(let i=0;i*step<920 && ensemble.members.size;i++) ensemble.plan(i*step);
  const score=core.validateScore(ensemble.snapshot(920));
  let result;
  const scope={OpenModular:core,importScripts(){},self:{postMessage(r){result=r;}}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../modular-export-worker'),'utf8'),scope);
  scope.self.onmessage({data:recipe});
  assert.ok(result.score,result.error);
  assert.deepEqual(structuredClone(result.score),score);
  return score;
}

test('the complete four-part Long candidate arises from normal generation',()=>{
  const score=run(42,121,'long',4,true);
  assert.equal(score.version,60);
  assert.deepEqual(score,run(42,121,'long',4,true,.1));
  const old=run(42,121,'long',4,true,.2,core.OpeningStudyEnsemble);
  assert.deepEqual({...score,version:59},old);
});

test('melody, harmony, rhythm and exposure vary independently of the saved fixture',()=>{
  const variants=[new Set(),new Set(),new Set()], positions=new Set();
  for(let seed=0;seed<512;seed++){
    const rows=core.generateOpening(seed,121,false);
    for(const [i,k] of ['lead','name','duration'].entries()) variants[i].add(rows.map(r=>r[k]).join());
    positions.add(rows.findIndex(r=>r.root===null));
    const short=core.generateOpening(seed,110+seed%91,true);
    assert.ok(short.reduce((t,r)=>t+r.duration,0)<=17);
  }
  assert.ok(variants.every(set=>set.size>450));
  assert.ok(positions.has(-1) && positions.size>4);
});

test('new studies validate and export with different roots and player counts',()=>{
  for(const length of ['short','long']) for(const [seed,tone,count] of [[0,110,1],[3,200,8],[5,124,2],[17,170,3]]){
    const score=run(seed,tone,length,count,count!==1);
    assert.equal(score.events.some(e=>e.hatResidue),count!==1);
    assert.ok(score.events.some(e=>e.bellSwell));
  }
});
