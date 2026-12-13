const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
const core=require('../modular-core');

function run(seed,length,count=4,drums=true,Planner=core.BackbeatStudyEnsemble,step=.2,tone=121) {
  const e=new Planner({seed,tone,now:0});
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
    const ramp=w.barPlans.filter(p=>p.rampBar!==undefined);
    const beginning=a=>a.events.filter(x=>!x.notes[0].freq&&x.at<bars[0].at-1e-7);
    assert.deepEqual(beginning(e),beginning(old.e));
    const origin=e.events[0].at;
    const start=ramp[0].at-2*4*beat-origin;
    const strike=ramp[0].at-4*beat-origin;
    const end=bars[0].at-origin;
    assert.ok(Math.abs(w.bellPassage.resume-bars[0].at)<1e-7);
    assert.equal(ramp.length,16);
    const inside=x=>x.time>=start-1e-7 && x.time<end-1e-7;
    const pitched=s=>s.events.filter(x=>x.notes[0].freq&&!inside(x)).map(({id,spectralMotion,...rest})=>rest);
    assert.deepEqual(pitched(score),pitched(old.score));
    const isolated=score.events.filter(x=>inside(x)&&x.notes[0].freq);
    assert.equal(isolated.length,8);
    const toll=isolated[0].notes[0];
    assert.equal(isolated[0].softOpenToll,true);
    assert.equal(score.events.filter(x=>x.softOpenToll).length,isolated.length);
    assert.ok(isolated.every(x=>x.softOpenToll&&x.notes[0].kind==='bell'));
    assert.ok(isolated.every(x=>x.tollVariation.stablePitch===true));
    assert.ok(isolated.every(x=>x.tollVariation.seed===isolated[0].tollVariation.seed));
    assert.equal(isolated[0].tollVariation.progress,0);
    assert.ok(isolated.every((x,i)=>x.tollVariation.progress<1&&(!i||x.tollVariation.progress>isolated[i-1].tollVariation.progress)));
    const originalBells=old.score.events.filter(x=>x.time>=strike-1e-7&&x.time<end-1e-7&&x.notes[0].kind==='bell');
    assert.deepEqual(isolated.map(x=>x.time),originalBells.map(x=>x.time));
    assert.deepEqual([...new Set(isolated.map(x=>x.notes[0].freq))],[originalBells[0].notes[0].freq]);
    assert.ok(isolated.at(-1).time-isolated[0].time>12*4*beat);
    assert.ok(score.events.some(x=>x.time>=end&&x.time<end+4*4*beat&&x.notes[0].kind==='organ'));
    assert.equal(toll.kind,'bell');
    assert.equal(toll.production.bellProfile,1);
    assert.equal(toll.freq,old.score.events.find(x=>x.time===isolated[0].time&&x.notes[0].kind==='bell').notes[0].freq);
    assert.ok(toll.fmEnvelope.every((x,i,a)=>!i || x.level<a[i-1].level));
    assert.ok(score.events.some(x=>inside(x)&&x.notes[0].kind==='hat'));
    const rounded=a=>a.map(x=>Math.round(100*x)/100);
    for(const p of bars.slice(0,7)) assert.ok(rounded(p.snareSteps).includes(3));
    assert.deepEqual(rounded(bars[7].snareSteps),[3.5]);
    assert.deepEqual(rounded(bars[8].snareSteps),[1,1.5,3]);
    const active=bars.slice(8,14).flatMap(p=>p.snareSteps);
    assert.ok(active.filter(t=>Math.abs(t-Math.round(t))>.01).length>=8);
    for(const p of bars) {
      const steps=p.snareSteps;
      for(let i=1;i<steps.length;i++) assert.ok(steps[i]-steps[i-1]>.2);
      for(const step of steps) {
        const phase=step*2-Math.floor(step*2+1e-7);
        if(Math.abs(phase)<1e-6) continue;
        // Swung sixteenths relax towards straight time during recollection.
        assert.ok(phase>=.5-1e-6 && phase<=p.swing+1e-6);
        if(p.backbeatBar<12) assert.ok(Math.abs(phase-p.swing)<1e-6);
      }
    }
    assert.deepEqual(bars[15].kickSteps,[]);
    assert.ok(bars[0].swing>=.54 && bars[0].swing<=.56);
    const firstHat=bars[0].dryHatSteps[0];
    assert.ok(Math.abs(firstHat-.5*bars[0].swing)<1e-7);
    const hats=e.events.filter(x=>x.notes[0].kind==='hat'&&x.at>=bars[0].at&&x.at<bars[12].at);
    const opens=hats.filter(x=>x.notes[0].open);
    assert.ok(opens.length>=3);
    for(const x of opens){
      const next=hats[hats.indexOf(x)+1];
      assert.ok(!next.notes[0].open && next.at-x.at<x.notes[0].duration);
    }
    assert.ok(hats.some((x,i)=>i && x.at-hats[i-1].at<beat*.16));
    assert.ok(hats.some(x=>x.notes[0].accentGain>2));
    assert.ok(hats.some(x=>x.notes[0].velocity<=.25));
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

test('faster Long grooves retain chokes and fit the rolling score limit',()=>{
  for(const seed of [3,4,11,19,21]){
    const {score,e}=run(seed,'long',1+seed%8);
    const w=e.drumWindows.at(-1);
    assert.ok(w.bpm>=116);
    const hats=score.events.filter(x=>x.notes[0].kind==='hat' && x.time>e.rhythmShiftAt+16*240/w.bpm && x.time<w.fadeStart-2);
    assert.ok(hats.some(h=>h.notes[0].open));
    for(let i=0;i<hats.length-1;i++){
      const n=hats[i].notes[0];
      if(n.open) assert.ok(!hats[i+1].notes[0].open && hats[i+1].time-hats[i].time<n.duration);
    }
  }
});

test('each ordinary transition repeats one generated pitch across lengths, roots and rosters',()=>{
  const anchors=new Set();
  for(const length of ['short','long'])for(const [seed,tone,count] of [[0,110,1],[7,160,4],[19,200,8]]){
    const {score}=run(seed,length,count,true,core.BackbeatStudyEnsemble,.2,tone);
    const bells=score.events.filter(e=>e.softOpenToll);
    assert.ok(bells.length>=4);
    assert.equal(new Set(bells.map(e=>e.notes[0].freq)).size,1);
    assert.ok(bells.every(e=>e.tollVariation.stablePitch));
    anchors.add(bells[0].notes[0].freq);
  }
  assert.ok(anchors.size>=3,'ordinary runs must choose their own pitch');
});

