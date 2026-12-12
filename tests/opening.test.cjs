const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const core = require('../modular-core');

function run(seed, tone, length, players, step=.2) {
  const ensemble = new core.OpeningStudyEnsemble({seed,tone,now:0});
  for (let i=0; i<players; i++) ensemble.join('w'+i,{seed:81+i*136,length,now:0});
  ensemble.join('d',{role:'drummer',seed:91,length,level:1,now:0});
  const recipe = ensemble.exportRecipe();
  for (let i=0; i*step<920 && ensemble.members.size; i++) ensemble.plan(i*step);
  const score = core.validateScore(ensemble.snapshot(920));
  assert.equal(score.version,59);
  return {score,recipe};
}

test('Long matches all nine format-35 blocks through the exposed sixth',()=>{
  const {score,recipe}=run(42,121,'long',4);
  const old=new core.FasterKitEnsemble({seed:42,tone:121,now:0});
  for (const p of recipe.players) old.join(p.id,{...p,now:0});
  for(let i=0;i<200;i++) old.plan(i/5);
  const original=old.events.filter(e=>e.at<old.origin+39);
  const events=score.events.filter(e=>e.notes[0].freq).slice(0,42);
  assert.equal(original.length,42);
  for(const [i,e] of events.entries()){
    const ref=original[i];
    assert.ok(Math.abs(e.time-events[0].time-(ref.at-old.origin))<1e-8);
    assert.equal(e.seed,ref.seed);
    const n=e.notes[0], r=ref.notes[0];
    for(const key of ['kind','freq','duration','envelope','fmEnvelope','production']) assert.deepEqual(n[key],r[key]);
    assert.ok(Math.abs(n.volume-r.volume)<1e-10);
  }
  assert.deepEqual(run(42,121,'long',4,.1).score,score);
  let result;
  const scope={OpenModular:core,importScripts(){},self:{postMessage(r){result=r;}}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../modular-export-worker'),'utf8'),scope);
  scope.self.onmessage({data:recipe});
  assert.equal(JSON.stringify(result.score),JSON.stringify(score),result.error);
});

test('all treatments fit Short and Long, crossing registers and window counts',()=>{
  const modes=new Set();
  for(let seed=0;seed<32;seed++) {
    const phrase=core.openingPhrase(seed,121,false);
    modes.add(phrase.map(row=>row.lead+'-'+row.duration).join());
  }
  assert.equal(modes.size,4);
  for(const length of ['short','long']) for(const [seed,tone,count] of [[42,121,4],[0,110,1],[3,200,8],[5,124,2],[17,170,3]]){
    const {score}=run(seed,tone,length,count);
    const bells=score.events.filter(e=>e.notes[0].kind==='bell');
    assert.ok(Math.abs(bells[8].time-bells[0].time-(length==='short'?13.6:34))<1e-7);
    assert.ok(bells.slice(0,9).every(e=>!e.bellSwell));
    assert.ok(bells.some(e=>e.bellSwell));
    assert.ok(score.events.some(e=>e.hatResidue));
    assert.ok(score.events.at(-1).time<=(length==='short'?180:900));
  }
});
