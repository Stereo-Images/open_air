const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const core = require('../modular-core');

function run(length, arrangement, {seed=42,tone=121,players=4,drums=true,step=.2,start=0}={}) {
  const Planner = arrangement==='vocoder' ? core.VocoderStudyEnsemble :
    arrangement==='spectral' ? core.SpectralStudyEnsemble :
    arrangement==='arch' ? core.ArchStudyEnsemble :
    arrangement==='cathedral' ? core.CathedralStudyEnsemble :
    arrangement==='choir' ? core.OpenHatStudyEnsemble : core.ArpeggioStudyEnsemble;
  const e = new Planner({seed,tone,arrangement,now:start});
  for (let i=0;i<players;i++) e.join('w'+i,{length,seed:81+136*i,now:start});
  if (drums) e.join('d',{length,seed:91,role:'drummer',level:1,now:start});
  const recipe=e.exportRecipe(), dispatched=[];
  for (let i=0;i*step<920 && e.members.size;i++) {
    const now=start+i*step;
    for (const event of e.plan(now).events) if (event.performer==='arpeggio') {
      assert.ok(event.at>=now+.03 && event.at<=now+1.5);
      dispatched.push(event);
    }
  }
  const score=core.validateScore(e.snapshot(start+920));
  const arps=score.events.filter(event=>event.performer==='arpeggio');
  assert.equal(arps.length,dispatched.length);
  return {e,score,recipe,arps};
}
function offline(recipe) {
  let out;
  const host={OpenModular:core,importScripts(){},self:{postMessage(msg){out=msg}}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../modular-export-worker'),'utf8'),host);
  assert.doesNotThrow(()=>host.self.onmessage({data:recipe}));
  assert.ifError(out.error);
  return JSON.parse(JSON.stringify(out.score));
}
const backing=score=>score.events.filter(e=>e.performer!=='arpeggio').map(({id,...e})=>e);
for (const length of ['short','long']) {
  test(length+' has the same line on saw and organ and preserves every choir and kit event',()=>{
    const control=run(length,'choir'),saw=run(length,'arpeggio'),organ=run(length,'organ-arp');
    assert.equal(control.score.version,68);
    assert.equal(saw.score.version,69);
    assert.deepEqual(backing(saw.score),backing(control.score));
    assert.ok(saw.arps.length>15);
    assert.ok(saw.arps.some(e=>e.notes[0].legato));
    assert.ok(saw.arps.some(e=>!e.notes[0].legato));
    assert.ok(organ.arps.every(e=>e.notes[0].organ));
    for (const take of [saw,organ]) {
      assert.equal(take.recipe.planner,'arpeggio-study');
      assert.deepEqual(offline(take.recipe),take.score);
    }
    for(const event of organ.arps) delete event.notes[0].organ;
    assert.deepEqual(organ.score,saw.score);
    assert.deepEqual(run(length,'arpeggio',{step:.1}).score,saw.score);
  });
  test(length+' cathedral saw adds sixteenth pickups and a moving top line without changing the ensemble',()=>{
    const control=run(length,'choir'),{score,recipe,arps,e}=run(length,'cathedral');
    assert.equal(score.version,70);
    assert.equal(recipe.planner,'cathedral-study');
    assert.equal(recipe.arrangement,'cathedral');
    assert.deepEqual(backing(score),backing(control.score));
    assert.deepEqual(offline(recipe),score);
    assert.deepEqual(run(length,'cathedral',{step:.1}).score,score);
    assert.equal(arps.length,e.studyLine.flatMap(r=>r.arpeggio||[]).length);
    const gaps=arps.slice(1).map((n,i)=>n.time-arps[i].time);
    assert.ok(gaps.some(t=>t<.15) && gaps.every(t=>t>=.1));
    const high=arps.map(e=>e.notes[0]).filter(n=>n.legato);
    assert.ok(new Set(high.map(n=>n.freq)).size>1);
    const replies=arps.map(e=>e.notes[0]).filter(n=>!n.legato);
    assert.ok(replies.length>2*high.length);
    assert.ok(replies.every(n=>n.duration<.28));
    assert.ok(arps[0].notes[0].legato);
    assert.ok(arps[1].notes[0].freq<arps[0].notes[0].freq);
    assert.ok(gaps.some(t=>t>.51 && t<1.1));
    assert.ok(arps.some(e=>e.notes[0].cutoff>1600));
    assert.ok(arps.every(e=>!e.notes[0].organ));
  });
  test(length+' arch preserves the ensemble, the renderer and the earlier recipe',()=>{
    const {score,recipe,arps,e}=run(length,'arch'), prior=run(length,'cathedral');
    assert.equal(recipe.planner,'arch-study');
    assert.equal(recipe.arrangement,'cathedral');
    assert.equal(score.version,70);
    assert.deepEqual(backing(score),backing(prior.score));
    assert.deepEqual(offline(recipe),score);
    assert.deepEqual(offline({...recipe,planner:'cathedral-study'}),prior.score);
    assert.deepEqual(run(length,'arch',{step:.1}).score,score);
    assert.equal(arps.length,e.studyLine.flatMap(r=>r.arpeggio||[]).length);
    assert.ok(arps.length<prior.arps.length);
    const offset=e.events[0].at-e.origin+e.studyLine[0].at;
    assert.ok(arps.some(a=>{
      const time=a.time+offset, row=e.studyLine.findLast(r=>r.at<=time+1e-6);
      const next=e.studyLine.find(r=>r.at>time+1e-6 && r.chord.name!==row.chord.name);
      return next && time+a.notes[0].duration>next.at+.05;
    }));
  });
  test(length+' spectral saw preserves every arch event and selects the new renderer only for new recipes',()=>{
    for (const options of [{},{seed:17,players:3,tone:142,drums:false}]) {
      const {score,recipe}=run(length,'spectral',options);
      const prior=run(length,'arch',options);
      assert.equal(recipe.planner,'spectral-study');
      assert.equal(recipe.arrangement,'cathedral');
      assert.equal(score.version,71);
      assert.deepEqual({...score,version:70},prior.score);
      assert.deepEqual(offline(recipe),score);
      assert.deepEqual(offline(prior.recipe),prior.score);
    }
  });
  test(length+' vocoder picks its spots in ordinary play and preserves every other event',()=>{
    const strip=s=>s.events.filter(x=>x.performer!=='vocoder').map(({id,...event})=>event);
    for (const options of [{},{seed:6,players:8,tone:200,drums:false},{seed:17,players:1,tone:110}]) {
      const {e,score,recipe}=run(length,'vocoder',options);
      const old=run(length,'spectral',options);
      assert.equal(recipe.planner,'vocoder-study');
      assert.equal(recipe.arrangement,'vocoder');
      assert.equal(score.version,72);
      assert.deepEqual(strip(score),strip(old.score));
      assert.deepEqual(offline(recipe),score);
      const hits=score.events.filter(ev=>ev.performer==='vocoder');
      assert.equal(hits.length,e.studyLine.flatMap(row=>row.vocoder||[]).length);
      if (!options.seed) {
        assert.ok(hits.some(ev=>ev.notes[0].syllable==='oh'));
        assert.ok(hits.some(ev=>ev.notes[0].syllable==='ah'));
        const groups=hits.filter((ev,i)=>!i||ev.time-hits[i-1].time>4);
        assert.equal(groups.length,length==='short'?1:3);
        assert.deepEqual(run(length,'vocoder',{step:.1}).score,score);
      }
      const offset=e.events[0].at-e.origin+e.studyLine[0].at;
      for (const event of hits) {
        const n=event.notes[0], t=event.time+offset;
        const row=e.studyLine.findLast(r=>r.at<=t+1e-6);
        assert.ok(!row.voice && !row.hint && row.underVoice===undefined);
        assert.ok((length==='short'?[1]:[1,2,4]).includes(row.section));
        assert.ok(n.duration<=.15 && n.duration>=.06);
        assert.equal(n.pitches.length,3);
        const pcs=n.pitches.map(f=>(Math.round(12*Math.log2(f/score.tone))+120)%12);
        assert.equal(new Set(pcs).size,3);
        assert.ok(pcs.every(p=>row.chord.tones.includes(p)));
        if (length==='short' && e.drumWindows[0]) {
          const w=e.drumWindows[0], now=event.time+e.events[0].at;
          assert.ok(now>=e.rhythmShiftAt+64*60/w.bpm-1e-6);
          assert.ok(now+n.duration<w.start+w.openHats.start*60/w.bpm);
        }
        assert.ok(old.arps.every(a=>a.time+a.notes[0].duration<=event.time || a.time>=event.time+n.duration));
      }
    }
  });
  for (const arrangement of ['arpeggio','cathedral','arch','spectral'])
  test(length+' '+arrangement+' follows the generated chords, leaving the voice and tempo transition clear',()=>{
    for(const [seed,tone,players,drums] of [[42,121,4,true],[0,110,1,false],[6,200,8,true],[17,142,3,false]]) {
      const {score,e,arps}=run(length,arrangement,{seed,tone,players,drums,step:.4,start:72});
      const singer=score.events.find(event=>event.notes[0].kind==='vowel');
      assert.ok(arps.length>0);
      const offset=e.events[0].at-e.origin+e.studyLine[0].at;
      for (const event of arps) {
        const n=event.notes[0], time=event.time+offset;
        const row=e.studyLine.findLast(r=>r.at<=time+1e-6);
        assert.ok(![0,6].includes(row.section));
        const semi=12*Math.log2(n.freq/tone);
        assert.ok(Math.abs(semi-Math.round(semi))<1e-6);
        assert.ok(row.chord.tones.includes((Math.round(semi)+12)%12));
        if (arrangement!=='arpeggio') {
          const next=e.studyLine.find(r=>r.at>time+1e-6 && r.chord.name!==row.chord.name);
          if (next && time+n.duration>next.at+.05) {
            assert.ok(n.legato);
            assert.ok(next.chord.tones.includes((Math.round(semi)+12)%12));
          }
        }
        if (singer) assert.ok(event.time+n.duration<=singer.time || event.time>=singer.time+singer.notes[0].duration);
        if (drums) {
          const t=event.time+e.events[0].at;
          assert.ok(t<e.rhythmShiftAt || t>=e.rhythmShiftAt+64*60/e.drumWindows.at(-1).bpm-1e-6);
        }
      }
    }
  });
}
test('the arch takes its pitches from the ensemble and recalls the opening figure',()=>{
  for(const length of ['short','long']) {
    const {score,arps}=run(length,'arch');
    const groups=[];
    for(const event of arps) {
      if(!groups.length || event.time-groups.at(-1).at(-1).time>4) groups.push([]);
      groups.at(-1).push(event);
    }
    const freq=e=>e.notes[0].freq;
    const bells=score.events.filter(e=>e.notes[0].kind==='bell');
    const voice=score.events.find(e=>e.notes[0].kind==='vowel');
    const before=group=>bells.findLast(b=>b.time<group[0].time);
    const after=group=>bells.find(b=>b.time>group.at(-1).time);
    assert.equal(freq(groups.findLast(g=>g.at(-1).time<voice.time).at(-1)),freq(voice));
    if(length==='short') {
      assert.equal(groups.length,2);
      assert.equal(freq(groups[0][0]),freq(before(groups[0]))*2);
      assert.equal(freq(groups[0].at(-1)),freq(after(groups[0])));
      assert.equal(freq(groups[1][0]),freq(before(groups[1])));
    } else {
      assert.equal(groups.length,5);
      const [hint,call,answer,memory,returning]=groups;
      const figure=hint.slice(1,5).map(freq);
      assert.equal(freq(hint[0]),freq(before(hint)));
      assert.deepEqual(call.slice(0,4).map(freq),figure);
      assert.equal(freq(answer[0]),freq(before(answer)));
      assert.deepEqual(memory.map(freq),figure.slice(0,2));
      assert.deepEqual(returning.slice(2,6).map(freq),figure);
      assert.equal(freq(returning.at(-1))*2,freq(after(returning)));
      for (const group of [call,answer,returning]) {
        const end=group.at(-1);
        assert.ok(end.notes[0].legato);
        assert.ok(end.time-group.at(-2).time>1);
      }
    }
  }
});
test('a shared chord keeps both the saw phrase and the later vocoder attacks',()=>{
  const {e,score,arps}=run('short','vocoder',{seed:21});
  assert.ok(e.studyLine.some(row=>row.arpeggio?.length && row.vocoder?.length));
  assert.equal(arps.length, e.studyLine.flatMap(row=>row.arpeggio||[]).length);
  assert.equal(score.events.filter(ev=>ev.performer==='vocoder').length,
    e.studyLine.flatMap(row=>row.vocoder||[]).length);
  const parts=s=>s.events.filter(ev=>ev.performer!=='vocoder').map(({id,...ev})=>ev);
  assert.deepEqual(parts(score),parts(run('short','spectral',{seed:21}).score));
});
test('vocoder import bounds the chord, vowel, spacing, renderer and performer',()=>{
  const {score}=run('short','vocoder');
  const event=score.events.find(e=>e.performer==='vocoder'), note=event.notes[0];
  const only={...score,events:[event]};
  for(const edit of [{duration:1},{volume:.05},{syllable:'other'},{pan:2},
    {pitches:[200,300]},{pitches:[190,190,230]},{pitches:[200,250,800]}])
    assert.throws(()=>core.validateScore({...only,events:[{...event,notes:[{...note,...edit}]}]}));
  assert.throws(()=>core.validateScore({...only,version:71}));
  assert.throws(()=>core.validateScore({...only,events:[{...event,performer:'arpeggio'}]}));
  assert.throws(()=>core.validateScore({...only,events:[event,{...event,time:event.time+.1}]}));
});
test('cathedral scores bound the new pitches, envelopes and sixteenth pickups',()=>{
  const {score,arps}=run('short','cathedral'),event=arps[0],note=event.notes[0];
  for (const edit of [{organ:true},{duration:.09},{cutoff:2251},{freq:572},{volume:.03}]) {
    assert.throws(()=>core.validateScore({...score,events:[{...event,notes:[{...note,...edit}]}]}));
  }
  assert.throws(()=>core.validateScore({...score,events:[event,{...arps[1],time:event.time+.095}]}));
});
test('arpeggios require a bounded part in a current score',()=>{
  const {score,arps}=run('short','arpeggio'),event=arps[0],note=event.notes[0];
  const only={...score,events:[event]};
  assert.throws(()=>core.validateScore({...only,version:68}));
  for(const edit of [{freq:5000},{volume:.1},{duration:4},{cutoff:8000},{organ:'true'},{legato:null}]) {
    assert.throws(()=>core.validateScore({...only,events:[{...event,notes:[{...note,...edit}]}]}));
  }
  assert.throws(()=>core.validateScore({...only,events:[event,event]}));
  assert.throws(()=>core.validateScore({...only,events:[{...event,performer:'bass'}]}));
});
