const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),core=require('../modular-core');
function run(seed,length,{Planner=core.SkitterStudyEnsemble,count=4,tone=121,drums=true,step=.2}={}){
 const e=new Planner({seed,tone,now:0});
 for(let i=0;i<count;i++)e.join('w'+i,{seed:81+i*136,length,now:0});
 if(drums)e.join('d',{role:'drummer',seed:91,length,level:1,now:0});
 const recipe=e.exportRecipe(),sent=[];
 for(let i=0;i*step<1000&&e.members.size;i++)sent.push(...structuredClone(e.plan(i*step).events));
 sent.sort((a,b)=>a.at-b.at||a.id-b.id);const origin=sent[0].at;
 const score=core.validateScore(e.snapshot(1000));
 assert.deepEqual(core.validateScore({...score,events:sent.map(({at,...e})=>({...e,time:at-origin}))}),score);
 return {e,score,recipe,origin};
}
const musical=events=>events.map(({id,...e})=>e);
for(const length of ['short','long'])test(length+' has on-beat hats, alternating short openings and light sixteenth skips',()=>{
 const {e,score,recipe,origin}=run(42,length),old=run(42,length,{Planner:core.ChordAccentStudyEnsemble});
 assert.equal(score.version,66);assert.equal(recipe.planner,'skitter-study');
 const nonHats=s=>musical(s.events.filter(e=>e.notes[0].kind!=='hat'));
 assert.deepEqual(nonHats(score),nonHats(old.score),'only hats change');
 const w=e.drumWindows.at(-1),beat=60/w.bpm;
 const a=w.bassBreak.rampEnd-origin,b=w.barPlans.filter(p=>p.skitter).at(-1).at+4*beat-origin;
 const outside=s=>musical(s.events.filter(e=>e.time<a-1e-7||e.time>=b-1e-7));
 assert.deepEqual(outside(score),outside(old.score),'opening, linear ramp and closing fade remain exact');
 const hats=score.events.filter(e=>e.notes[0].kind==='hat'&&e.time>=a&&e.time<b);
 assert.ok(hats.some(e=>e.notes[0].open));
 assert.ok(hats.some(e=>e.notes[0].velocity<.24));
 assert.ok(hats.some((e,i)=>i&&e.time-hats[i-1].time<beat*.3));
 const accents=score.events.filter(e=>e.chordAccent);
 for(const p of w.barPlans.filter(p=>p.backbeatBar!==undefined&&p.at>=a+origin&&p.at+4*beat<b+origin)){
  // Chord arrivals can replace the nearest hat strokes. Other whole beats
  // must retain their closed pulse instead of the old all-offbeat pattern.
  for(let n=0;n<4;n++){
   const at=p.at-origin+n*beat;
   if(accents.some(e=>Math.abs(e.time-at)<beat*.5))continue;
   assert.ok(hats.some(e=>Math.abs(e.time-at)<1e-7&&!e.notes[0].open),`missing beat ${at}`);
  }
 }
 for(let i=0;i<hats.length-1;i++)if(hats[i].notes[0].open){
  assert.equal(hats[i+1].notes[0].open,false);
  assert.ok(hats[i+1].time-hats[i].time<=beat*.56+1e-7);
  assert.ok(hats[i].notes[0].velocity<=.4);
 }
 for(const step of [.08,.1])assert.deepEqual(run(42,length,{step}).score,score);
 let result;const scope={OpenModular:core,importScripts(){},self:{postMessage:r=>result=r}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../modular-export-worker'),'utf8'),scope);
 scope.self.onmessage({data:recipe});assert.ifError(result.error);
 assert.deepEqual(JSON.parse(JSON.stringify(result.score)),score);
});
test('ordinary skitter grooves stay bounded across routes, tempos, roots and rosters',()=>{
 const routes=new Set();let maximum=0;
 for(const length of ['short','long'])for(const seed of [0,3,4,7,11,19,21,42]){
  const {score,e}=run(seed,length,{count:seed===0?1:8,tone:seed%2?200:121});routes.add(e.route.name);
  const queue=[];for(const event of score.events){while(queue.length&&queue[0]<=event.time-60)queue.shift();queue.push(event.time);maximum=Math.max(maximum,queue.length);}
 }
 assert.equal(routes.size,3);assert.ok(maximum<=560);
 // The increased density allowance belongs only to the new format.
 const score=run(42,'long',{count:8}).score;
 assert.throws(()=>core.validateScore({...score,version:65}));
 const kick=score.events.find(e=>e.notes[0].kind==='kick');
 assert.throws(()=>core.validateScore({...score,events:Array.from({length:561},(_,i)=>({...kick,id:i+1,time:i*.01}))}));
 for(const length of ['short','long']){
  const a=run(42,length,{drums:false}).score,b=run(42,length,{drums:false,Planner:core.ChordAccentStudyEnsemble}).score;
  assert.deepEqual({...a,version:b.version},b);
 }
});
