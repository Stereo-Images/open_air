const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),core=require('../modular-core');

function run(seed,length,{Planner=core.ChordAccentStudyEnsemble,count=4,tone=121,drums=true,step=.2}={}) {
 const e=new Planner({seed,tone,now:0});
 for(let i=0;i<count;i++)e.join('w'+i,{seed:81+i*136,length,now:0});
 if(drums)e.join('d',{seed:91,role:'drummer',level:1,length,now:0});
 const recipe=e.exportRecipe(),delivered=[];
 for(let i=0;i*step<1000&&e.members.size;i++) {
  const now=i*step,result=e.plan(now);
  assert.ok(result.events.every(event=>event.at>=now+.03-1e-7),'never dispatch a late hit');
  // Copy at dispatch: later queue edits must not alter an already scheduled hit.
  delivered.push(...structuredClone(result.events));
 }
 const score=core.validateScore(e.snapshot(1000));
 delivered.sort((a,b)=>a.at-b.at||a.id-b.id);
 const origin=delivered[0].at;
 const sent=core.validateScore({...score,events:delivered.map(({at,...event})=>({...event,time:at-origin}))});
 assert.deepEqual(sent,score,'live events equal the captured score');
 return {e,recipe,score,origin};
}
const musical=events=>events.map(({id,...event})=>event);
const pitched=score=>musical(score.events.filter(e=>['bell','organ','bass'].includes(e.notes[0].kind)));
const drums=score=>score.events.filter(e=>['kick','hat','snare'].includes(e.notes[0].kind));

for(const length of ['short','long'])test(length+' ties genuine chord changes and the bass return to one kick and closed hat',()=>{
 const current=run(42,length),prior=run(42,length,{Planner:core.BassReturnStudyEnsemble});
 const {score,e,origin}=current;
 assert.equal(score.version,65);assert.equal(current.recipe.planner,'chord-accent-study');
 assert.deepEqual(pitched(score),pitched(prior.score),'all pitches, chord timings, levels and envelopes survive');
 const changes=[];let last;
 for(const event of prior.e.events.filter(e=>e.notes[0].kind==='bell')) {
  if(event.harmony!==last)changes.push(event.at);
  last=event.harmony;
 }
 const returned=score.events.find(e=>e.bassReturn);
 const accents=score.events.filter(e=>e.chordAccent);
 assert.ok(accents.length>=4);
 for(const accent of accents) {
  assert.ok(changes.some(at=>Math.abs(at-origin-accent.time)<1e-7)||Math.abs(accent.time-returned.time)<1e-7,'no revoicing-only accents');
  assert.ok(['kick','hat'].includes(accent.notes[0].kind));
  const pair=accents.filter(other=>Math.abs(other.time-accent.time)<1e-7);
  assert.deepEqual(pair.map(e=>e.notes[0].kind).sort(),['hat','kick']);
  const hat=pair.find(e=>e.notes[0].kind==='hat').notes[0];
  assert.equal(hat.open,false);assert.ok(hat.duration<=.05);
  assert.equal(score.events.filter(e=>e.notes[0].kind==='kick'&&Math.abs(e.time-accent.time)<.12-1e-7).length,1,'no kick flam');
 }
 assert.ok(accents.some(e=>Math.abs(e.time-returned.time)<1e-7),'bass return has a shared rhythmic arrival');
 for(const w of e.drumWindows) {
  const bar=240/w.bpm,main=w.section===(e.form.short?1:3);
  const fadeStart=Math.min(w.fadeStart??Infinity,w.nominalEnd-(e.form.short?8:12)*bar);
  const end=Math.min(w.end,w.kickEnd,main?fadeStart:Infinity);
  for(const at of changes.filter(at=>at>=w.start-1e-7&&at<end-1e-7)) {
   if(w.bassBreak&&at>=w.bassBreak.start-1e-7&&at<w.bassBreak.rampEnd-1e-7)continue;
   if(!main&&Math.floor((at-w.start)/bar+1e-7)%16===15)continue;
   assert.ok(accents.some(e=>Math.abs(e.time-(at-origin))<1e-7),`unmarked chord at ${at}`);
  }
  if(w.bassBreak) {
   const inRamp=event=>event.time>=w.bassBreak.start-origin-1e-7&&event.time<w.bassBreak.rampEnd-origin-1e-7;
   assert.deepEqual(musical(drums(score).filter(inRamp)),musical(drums(prior.score).filter(inRamp)),'all linear-turn drum events stay exact');
   const fade=fadeStart-origin;
   assert.deepEqual(musical(drums(score).filter(e=>e.time>=fade-1e-7)),musical(drums(prior.score).filter(e=>e.time>=fade-1e-7)),'the closing dissolution stays exact');
  }
 }
 assert.deepEqual(musical(score.events.filter(e=>e.notes[0].kind==='snare')),musical(prior.score.events.filter(e=>e.notes[0].kind==='snare')),'snare syncopation survives');
 const hats=drums(score).filter(e=>e.notes[0].kind==='hat');
 assert.ok(hats.filter(e=>!e.chordAccent).length>hats.length*.8,'most hats retain their independent articulation');
 for(const step of [.08,.1])assert.deepEqual(run(42,length,{step}).score,score,'polling does not change the arrangement');
 let result;const scope={OpenModular:core,importScripts(){},self:{postMessage:r=>result=r}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../modular-export-worker'),'utf8'),scope);
 scope.self.onmessage({data:current.recipe});assert.ifError(result.error);
 assert.deepEqual(JSON.parse(JSON.stringify(result.score)),score,'export and ordinary planning match');
 assert.throws(()=>core.validateScore({...score,version:64}));
 assert.throws(()=>core.validateScore({...score,events:score.events.map(event=>event===accents[0]?{...event,chordAccent:false}:event)}));
});

test('chord accents work across seeds, routes, roots and rosters; drum-free performances stay intact',()=>{
 const routes=new Set();
 for(const length of ['short','long'])for(const [seed,tone,count] of [[0,110,1],[7,160,4],[19,200,8],[3,121,4],[4,121,5],[11,121,4],[21,121,6]]) {
  const {score,e}=run(seed,length,{tone,count});
  routes.add(e.route.name);
  assert.ok(score.events.some(e=>e.chordAccent),`${seed} ${length} has accents`);
  assert.ok(!score.events.some(e=>e.notes[0].kind==='ride'));
  if(count===1)assert.ok(!score.events.some(e=>e.notes[0].kind==='bass'));
 }
 assert.deepEqual([...routes].sort(),['Borrowed light','Cool Dorian','Luminous']);
 for(const length of ['short','long']) {
  const score=run(42,length,{drums:false}).score,prior=run(42,length,{drums:false,Planner:core.BassReturnStudyEnsemble}).score;
  assert.deepEqual({...score,version:prior.version},prior);
 }
});
