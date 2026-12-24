const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const core = require('../modular-core');

function study({length, arrangement='choir', seed=42, tone=121, count=4, drums=true, old=false, step=.2}) {
  const Historical = arrangement==='original' ? core.PulseStudyEnsemble : core.SingingStudyEnsemble;
  const Planner = old ? Historical : core.OpenHatStudyEnsemble;
  const e = new Planner({seed,tone,arrangement,now:0});
  for (let i=0;i<count;i++) e.join('w'+i,{seed:81+i*136,now:0,length});
  if (drums) e.join('d',{role:'drummer',seed:91,level:1,now:0,length});
  const recipe=e.exportRecipe();
  for (let i=0; i*step<920 && e.members.size; i++) e.plan(i*step);
  const score = core.validateScore(e.snapshot(920));
  return {e,recipe,score,origin:e.events[0].at};
}

function offline(recipe) {
  let output;
  const scope={OpenModular:core,importScripts(){},self:{postMessage(result){output=result;}}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../modular-export-worker'),'utf8'),scope);
  scope.self.onmessage({data:recipe});
  assert.ifError(output.error);
  return JSON.parse(JSON.stringify(output.score));
}

// Score IDs are consecutive, so adding hats renumbers later events.
const select = (score,keep) => score.events.filter(keep).map(({id,...event})=>event);
const isHat = e => e.notes[0].kind==='hat';

function checkGroove({e,score,origin},length) {
  const w=e.drumWindows.at(-1), beat=60/w.bpm;
  const {start,end}=w.openHats;
  const from=w.start+start*beat-origin, to=w.start+end*beat-origin;
  const finalDry=Math.max(...score.events.map(e=>e.time+e.notes[0].duration));
  assert.ok(from>=(finalDry+core.roomSeconds(score.version)+.465)/2-1e-7);
  assert.ok(from>=e.rhythmShiftAt+64*beat-origin-1e-7);
  assert.ok(to<=w.nominalEnd-origin+1e-7);
  if (length==='long') assert.ok(to<=w.fadeStart-origin+1e-7);
  const inside=e=>e.time>=from-1e-7 && e.time<to-1e-7;
  const hats=select(score,event=>inside(event)&&isHat(event));
  assert.ok(hats.some(h=>h.notes[0].open));
  for (let i=0; i<end-start; i++) {
    const on = hats.find(h=>Math.abs(h.time-from-i*beat)<1e-7);
    assert.ok(on && !on.notes[0].open,'closed stroke on beat '+i);
    if (i+1<end-start)
      assert.ok(hats.some(h=>Math.abs(h.time-from-(i+.5)*beat)<1e-7 && h.notes[0].open));
  }
  for (const [i,hit] of hats.entries()) {
    const n=hit.notes[0];
    if (!n.open) continue;
    assert.ok(n.velocity<=.4);
    assert.ok(hats[i+1] && !hats[i+1].notes[0].open);
    assert.ok(hats[i+1].time-hit.time<=beat*.5+1e-7);
    assert.ok(hats[i+1].time-hit.time<n.duration);
  }
  if (length==='short') {
    assert.ok(hats.every(x=>x.hatResidue));
    assert.ok(hats.at(-1).notes[0].windowGain<hats[0].notes[0].windowGain);
  } else {
    assert.ok(hats.some(x=>x.notes[0].velocity<.23 && (x.time-from)/beat%1>.25));
  }
  return inside;
}

for (const length of ['short','long']) {
  test(length+' changes only second-half hats in all three arrangements',()=>{
    let expected;
    for (const arrangement of ['original','melody','choir']) {
      const options={length,arrangement};
      const prior=study({...options,old:true}), current=study(options);
      assert.equal(current.score.version,68);
      assert.equal(current.recipe.planner,'open-hat-study');
      const inside=checkGroove(current,length);
      const keep=e=>!isHat(e)||!inside(e);
      assert.deepEqual(select(current.score,keep),select(prior.score,keep));
      const hats=select(current.score,isHat);
      expected??=hats;
      assert.deepEqual(hats,expected);
      assert.deepEqual(offline(current.recipe),current.score);
      assert.deepEqual(offline(prior.recipe),prior.score);
      assert.deepEqual(study({...options,step:.1}).score,current.score);
    }
  });
  test(length+' observes the midpoint across tempos and leaves drummer-free scores intact',()=>{
    for (const [seed,count,tone] of [[0,1,110],[3,8,200],[7,2,159],[11,5,125]]) {
      checkGroove(study({length,seed,count,tone}),length);
    }
    const options={length,drums:false};
    const {score,recipe}=study(options);
    assert.deepEqual({...score,version:67},study({...options,old:true}).score);
    assert.deepEqual(score,offline(recipe));
  });
}

test('Short drops only snare hits inside the sixteen-bar ramp, including seeds with mid-ramp hits',()=>{
  for (const arrangement of ['original','melody','choir']) {
    const {recipe,score,e,origin}=study({length:'short',arrangement,seed:0});
    assert.equal(recipe.snareFreeTurn,true);
    const prior={...recipe};
    delete prior.snareFreeTurn;
    const legacy=offline(prior);
    const start=e.rhythmShiftAt-origin, end=start+64*60/e.kitBpm;
    const during=ev=>ev.notes[0].kind==='snare' && ev.time>=start && ev.time<end;
    assert.ok(legacy.events.some(during));
    assert.ok(!score.events.some(during));
    assert.deepEqual(select(score,()=>true),select(legacy,ev=>!during(ev)));
    assert.deepEqual(offline(recipe),score);
  }
});

test('the open-hat score limit is bounded and leaves the earlier formats alone',()=>{
  const {score}=study({length:'short'});
  const kick=score.events.find(e=>e.notes[0].kind==='kick');
  const dense=n=>({...score,events:Array.from({length:n},(_,i)=>({...kick,id:i+1,time:i*.1}))});
  assert.doesNotThrow(()=>core.validateScore(dense(560)));
  assert.throws(()=>core.validateScore(dense(561)));
  assert.doesNotThrow(()=>core.validateScore({...dense(560),version:69}));
  assert.throws(()=>core.validateScore({...dense(561),version:69}));
  assert.throws(()=>core.validateScore({...dense(481),version:67}));
});
