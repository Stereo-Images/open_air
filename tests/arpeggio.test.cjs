const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const core = require('../modular-core');

function run(length, arrangement, {seed=42,tone=121,players=4,drums=true,step=.2,start=0,vocalOpening}={}) {
  const Planner = ['cathedral-ah','layered-ah','recorded-ah'].includes(arrangement) ?
    (length==='short'?core.ArrivalStudyEnsemble:core.ConnectedStudyEnsemble) :
    arrangement==='arrival' ? core.ArrivalStudyEnsemble :
    arrangement==='connected' ? core.ConnectedStudyEnsemble :
    arrangement==='arc' ? core.ArcStudyEnsemble :
    arrangement==='dotted' ? core.DottedStudyEnsemble :
    arrangement==='spectral' ? core.SpectralStudyEnsemble :
    arrangement==='arch' ? core.ArchStudyEnsemble :
    arrangement==='cathedral' ? core.CathedralStudyEnsemble :
    arrangement==='choir' ? core.OpenHatStudyEnsemble : core.ArpeggioStudyEnsemble;
  const e = new Planner({seed,tone,arrangement,now:start,vocalOpening});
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
const withoutReleases=score=>JSON.parse(JSON.stringify(score,(key,value)=>key==='introRelease'?undefined:value));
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

test('dotted Long keeps every spectral event and follows the local beat, with or without drums',()=>{
  for (const options of [{},{seed:6,players:8,tone:200,drums:false}]) {
    const {score,recipe,arps}=run('long','dotted',options);
    const old=run('long','spectral',options);
    assert.equal(score.version,73);
    assert.equal(recipe.planner,'dotted-study');
    assert.deepEqual(offline(recipe),score);
    assert.deepEqual(offline(old.recipe),old.score);
    if (!options.seed) assert.deepEqual([...new Set(arps.map(a=>a.notes[0].bpm))],[121,115]);
    const clean=structuredClone(score);
    for(const e of clean.events) if(e.performer==='arpeggio') delete e.notes[0].bpm;
    assert.deepEqual({...clean,version:71},old.score);
  }
});

test('dotted Short returns to the same eight bars with a fuller answer and an exposed last line',()=>{
  for(const options of [{},{seed:0,players:1,tone:110,drums:false},{seed:4,players:8,tone:200},{seed:17,tone:142}]) {
    const {e,score,recipe,arps}=run('short','dotted',options);
    assert.equal(score.version,73);
    assert.equal(recipe.planner,'dotted-study');
    assert.deepEqual(offline(recipe),score);
    assert.deepEqual(run('short','dotted',{...options,step:.1}).score,score);
    const bells=score.events.filter(ev=>ev.notes[0].kind==='bell');
    const before=run('short','spectral',options).score.events.filter(ev=>ev.notes[0].kind==='bell');
    assert.deepEqual(bells.slice(0,4),before.slice(0,4));
    const at=bells[4].time, beat=60/e.kitBpm, bar=4*beat;
    const parts=[0,24,48].map(i=>{
      const start=at+i*bar;
      const within=event=>event.time>=start-1e-6&&event.time<start+8*bar-1e-6;
      // The following phrase may anticipate its first chord by an eighth.
      const tune=bells.filter(ev=>within(ev) && ev.time<start+8*bar-.5*beat-1e-6)
        .map(ev=>[Math.round((ev.time-start)/beat*1000),ev.notes[0].freq]);
      assert.deepEqual(tune.map(x=>x[0]),[0,3000,8000,16000,19000,24000]);
      return {tune,saw:arps.filter(within)};
    });
    assert.deepEqual(parts[0].tune,parts[1].tune);
    assert.deepEqual(parts[1].tune,parts[2].tune);
    assert.ok(parts[1].saw.length>parts[0].saw.length);
    assert.equal(parts[2].saw.length,3);
    assert.equal(parts.reduce((n,p)=>n+p.saw.length,0),arps.length);
    const singer=score.events.find(ev=>ev.notes[0].kind==='vowel');
    assert.ok(singer.time>=at+40*bar && singer.time+singer.notes[0].duration<at+48*bar);
    if (options.drums!==false) {
      assert.ok(Math.abs(e.rhythmShiftAt-e.events[0].at-at-8*bar)<1e-6);
      assert.ok(score.events.some(ev=>ev.notes[0].kind==='hat' && ev.notes[0].open && ev.time>at+32*bar));
    }
    const offset=e.events[0].at-e.origin+e.studyLine[0].at;
    for (const ev of arps) {
      const row=e.studyLine.findLast(r=>r.at<=ev.time+offset+1e-6);
      const note=ev.notes[0];
      assert.ok(row.chord.tones.includes((Math.round(12*Math.log2(note.freq/score.tone))+120)%12));
      assert.equal(note.bpm,e.kitBpm);
    }
  }
});

test('Short holds each chord for four or eight bars and brings back its opening voicing',()=>{
  const routes=new Set();
  for (const options of [{},{seed:0,tone:110,players:1,drums:false},{seed:4,tone:200,players:8},{seed:5,tone:159,players:3}]) {
    const {e,score,recipe,arps}=run('short','arc',options);
    assert.equal(recipe.planner,'arc-study');
    assert.equal(score.version,73);
    assert.deepEqual(offline(recipe),score);
    assert.deepEqual(run('short','arc',{...options,step:.4}).score,score);
    routes.add(e.route.name);
    assert.deepEqual(e.studyLine[0].notes,e.studyLine.at(-1).notes);
    assert.equal(e.studyLine[0].chord.name,e.studyLine.at(-1).chord.name);
    assert.notEqual(e.studyLine[4].chord.name,e.studyLine[0].chord.name);
    const bar=240/e.kitBpm;
    const bells=score.events.filter(ev=>ev.notes[0].kind==='bell'),start=bells[0].time;
    assert.equal(bells.length,9);
    assert.deepEqual(bells.map(b=>Math.round((b.time-start)/bar)),[0,8,12,16,24,32,40,44,48]);
    assert.ok(!score.events.some(ev=>ev.notes.some(n=>n.kind==='vowel')));
    assert.ok(arps.length>90);
    for (const ev of arps) {
      const row=e.studyLine.findLast(r=>r.at<=ev.time-start+1e-6);
      const note=ev.notes[0];
      assert.ok(row.chord.tones.includes((Math.round(12*Math.log2(note.freq/score.tone))+120)%12));
      assert.equal(note.bpm,e.kitBpm);
      assert.ok(ev.time+note.duration<=start+row.at+row.span+.05);
    }
  }
  assert.equal(routes.size,3);
});

test('the same hook survives three choruses, a bridge and a change of bass',()=>{
  for (const seed of [0,4,42]) {
    const {e,arps}=run('short','arc',{seed});
    const top=row=>row.arpeggio.filter(a=>a.note.legato).map(a=>[a.note.freq,+a.offset.toFixed(6)]);
    const line=e.studyLine,theme=top(line[3]);
    assert.equal(theme.length,8);
    assert.equal(new Set(theme.map(([pitch])=>pitch)).size,3);
    assert.deepEqual(top(line[5]),theme);
    assert.deepEqual(top(line[8]),theme);
    assert.equal(top(line[6]).length+top(line[7]).length,0);
    const replies=row=>row.arpeggio.filter(a=>!a.note.legato).length;
    assert.ok(replies(line[5])>replies(line[3]));
    assert.ok(replies(line[8])<replies(line[3]));
    assert.ok(line[5].arpeggio.some(a=>a.note.duration<.18));
    const alone=run('short','arc',{seed,drums:false}).arps;
    assert.deepEqual(alone.map(a=>a.notes),arps.map(a=>a.notes));
  }
});

test('Long holds a chord tone to each arrival and resumes from that pitch or its nearest neighbour',()=>{
  for (const [seed,tone,players,drums] of [[42,121,4,true],[22,142,3,false],[44,121,4,true],[63,159,2,true],[0,110,1,false],[1,200,8,true]]) {
    const options={seed,tone,players,drums};
    const {e,recipe,arps,score}=run('long','connected',options);
    assert.equal(recipe.planner,'connected-study');
    assert.equal(score.version,74);
    assert.deepEqual(backing(score),backing(run('long','dotted',options).score));
    assert.deepEqual(offline(recipe),score);
    const origin=e.events[0].at-e.origin+e.studyLine[0].at;
    const singer=score.events.find(x=>x.notes[0].kind==='vowel');
    const lines=e.sawLines.filter(l=>l.notes.length);
    for (const [i,line] of lines.entries()) {
      const {tail,end,release,resolve}=line.cadence;
      assert.ok(release>=end-.03 && release-tail>1.25);
      const tied=arps.find(a=>Math.abs(a.time+origin-tail)<1e-5);
      assert.ok(tied && tied.notes[0].legato);
      assert.ok(Math.abs(tied.notes[0].duration+tail-release)<1e-5);
      if (lines[i+1]) {
        const next=lines[i+1].notes[0].note;
        assert.ok(Math.abs(12*Math.log2(next.freq/tone)-resolve)<2.01);
      }
    }
    for (const {time,notes:[n]} of arps) {
      const t=time+origin, current=e.studyLine.findLast(r=>r.at<=t+1e-6);
      const pitch=(Math.round(12*Math.log2(n.freq/tone))+120)%12;
      assert.ok(current.chord.tones.includes(pitch));
      assert.ok(!e.studyLine.some(r=>r.at>t && r.at<t+n.duration-.05 && !r.chord.tones.includes(pitch)));
      if (singer) assert.ok(time+n.duration<=singer.time || time>=singer.time+singer.notes[0].duration);
    }
  }
});

test('extended holds require a legato saw in the new format',()=>{
  const {score,arps}=run('long','connected');
  const held=arps.find(a=>a.notes[0].duration>1.25);
  assert.ok(held);
  const check=(version,extra)=>core.validateScore({...score,version,
    events:[{...held,notes:[{...held.notes[0],...extra}]}]});
  assert.throws(()=>check(73,{}));
  assert.throws(()=>check(74,{legato:false}));
  assert.throws(()=>check(74,{duration:5.51}));
  assert.throws(()=>check(74,{bpm:undefined}));
  assert.doesNotThrow(()=>check(74,{duration:5.5}));
  assert.throws(()=>check(75,{duration:5.5}));
  assert.throws(()=>check(76,{legato:false}));
  assert.throws(()=>check(76,{duration:5.51}));
  assert.throws(()=>check(76,{bpm:undefined}));
  assert.doesNotThrow(()=>check(76,{duration:5.5}));
});

test('the earlier Short groove stays on one clock from bar 9 to 48 in the live room and in exports',()=>{
  for (const seed of [0,4,42]) for (const start of [0,1797963467.6328]) {
    const {e,score}=run('short','arc',{start,seed,step:.4});
    assert.equal(e.members.size,0);
    const beat=60/e.kitBpm,select=k=>score.events.filter(ev=>ev.notes[0].kind===k);
    const [first]=select('bell'),kicks=select('kick'),hats=select('hat');
    assert.equal(kicks.length,160);
    assert.equal(hats.length,189);
    assert.ok(hats.some(h=>h.notes[0].open));
    assert.equal(select('kit-stop').length,1);
    assert.ok(Math.abs(select('kit-stop')[0].time-first.time-192*beat)<1e-5);
    for (const [i,kick] of kicks.entries()) {
      const at=first.time+(32+i)*beat;
      assert.ok(Math.abs(kick.time-at)<1e-5);
      assert.ok(hats.some(h=>Math.abs(h.time-at-.5*beat)<1e-5));
    }
  }
});

test('Short opens with space for the bell and keeps the original verses, bridge and chorus tune',()=>{
  for (const options of [{},{seed:4,tone:200,players:8},{seed:0,tone:110,players:1,drums:false}]) {
    const {e,score,recipe,arps}=run('short','arrival',options);
    const old=run('short','arc',options);
    assert.equal(recipe.planner,'arrival-study');
    assert.equal(score.version,73);
    assert.deepEqual(offline(recipe),score);
    assert.deepEqual(run('short','arrival',{...options,step:.4}).score,score);
    const beat=60/e.kitBpm;
    const bells=score.events.filter(ev=>ev.notes[0].kind==='bell');
    assert.equal(bells.length,9);
    assert.ok(Math.abs(arps[0].time-bells[0].time-8.5*beat)<1e-6);
    assert.notEqual(arps[0].notes[0].freq,bells[0].notes[0].freq);
    const hook=e.studyLine[3].arpeggio.filter(a=>a.note.legato).map(a=>a.note.freq);
    assert.ok(arps.slice(0,3).every(ev=>hook.includes(ev.notes[0].freq)));
    const corePart=s=>s.events.filter(x=>x.time>=bells[1].time-1e-6 &&
      (x.time<bells.at(-1).time-1e-6 || x.performer!=='d')).map(({id,spectralMotion,...ev})=>ev);
    assert.deepEqual(corePart(score),corePart(old.score));
    if (options.drums===false) assert.ok(!score.events.some(ev=>ev.performer==='d'));
  }
});

test('Recorded Short sings the four-note call and preserves the downbeat across characters',()=>{
  for (const options of [{seed:42},{seed:0,tone:110},{seed:3,tone:184},{seed:3,tone:200,drums:false}]) {
    const {score,recipe,arps,e}=run('short','recorded-ah',options);
    assert.equal(recipe.vocalOpening,'hummed-b');
    assert.deepEqual(offline(recipe),score);
    const old=offline({...recipe,vocalOpening:'ninth-seventh'});
    const intro=arps.slice(0,7), beat=60/e.kitBpm;
    const [bell,verse]=score.events.filter(ev=>ev.notes[0].kind==='bell');
    const before=s=>s.events.filter(ev=>ev.performer==='arpeggio' && ev.time<verse.time);
    assert.equal(before(score).length,7);
    const outside=s=>s.events.filter(ev=>ev.performer!=='arpeggio' || ev.time>=verse.time);
    assert.deepEqual(outside(score),outside(old));
    const start=intro[0];
    assert.ok(Math.abs(start.time-bell.time-8.5*beat)<1e-6);
    for (const [i,tick] of [0,8,15,22].entries()) {
      assert.ok(Math.abs((intro[i].time-start.time)/beat-tick/6)<1e-6);
      const step=12*Math.log2(intro[i].notes[0].freq/start.notes[0].freq);
      assert.ok(Math.abs(step-[0,-1,2,4][i])<1e-6);
    }
    const ninth=intro[e.route.name==='Cool Dorian' ? 3 : 2];
    assert.ok(Math.abs(ninth.time+ninth.notes[0].duration+ninth.notes[0].introRelease-intro[5].time)<1e-6);
    assert.deepEqual(intro.slice(4).map(a=>a.time),before(old).slice(4).map(a=>a.time));
    assert.ok(intro[6].notes[0].introHold);
    assert.ok(Math.abs(intro[6].time+4*beat-verse.time)<1e-6);
    assert.ok(intro.slice(0,6).every(ev=>ev.notes[0].introRelease>0));
    if (options.seed===42) {
      assert.equal(intro[3].notes[0].freq,bell.notes[0].freq);
      assert.deepEqual(intro.slice(4),before(old).slice(4));
      assert.deepEqual(intro.map(a=>Math.round(a.notes[0].freq)),[242,228,272,305,242,228,242]);
    }
  }
});

test('The earlier ninth-seventh recipe sings seven notes and holds a common tone',()=>{
  for(const options of [{seed:42},{seed:4,tone:200},{seed:0,tone:110},
      {seed:23,players:1,drums:false},{seed:99,start:1797963467.6328,step:.4}]) {
    const {e,score,recipe,arps}=run('short','recorded-ah',{...options,vocalOpening:'ninth-seventh'});
    assert.equal(recipe.sevenNoteIntro,true);
    assert.equal(recipe.quarterNotes,true);
    assert.equal(recipe.vocalReleases,true);
    assert.equal(recipe.vocalOpening,'ninth-seventh');
    const verse=score.events.filter(ev=>ev.notes[0].kind==='bell')[1].time;
    const kick=score.events.find(ev=>ev.notes[0].kind==='kick');
    if(options.drums!==false)assert.ok(Math.abs(kick.time-verse)<1e-5);
    const intro=arps.filter(ev=>ev.time<verse-1e-5);
    assert.equal(intro.length,7);
    assert.ok(intro.every((ev,i)=>Math.abs(ev.notes[0].duration-[2,1,1,2,1,2,4][i]*60/e.kitBpm)<1e-8));
    const firstBell=score.events.find(ev=>ev.notes[0].kind==='bell');
    assert.ok(Math.abs(verse-firstBell.time-32*60/e.kitBpm)<1e-5);
    const last=intro.at(-1), n=last.notes[0];
    assert.ok(n.legato && n.introHold && !n.answerHz);
    assert.equal(n.introRelease,undefined);
    assert.equal(arps.filter(ev=>ev.notes[0].introRelease!==undefined).length,6);
    for (const [i,ev] of intro.slice(0,6).entries()) {
      const note=ev.notes[0], end=ev.time+note.duration+note.introRelease;
      const repeat=i===1 ? intro[5] : intro.slice(i+1).find(a=>a.notes[0].freq===note.freq);
      assert.ok(Math.abs(end-Math.min(ev.time+15*60/e.kitBpm,repeat?.time??verse))<1e-5);
      assert.ok(note.introRelease>0);
    }
    if(options.seed===42) {
      const sounding=intro.filter(ev=>ev.time+ev.notes[0].duration+(ev.notes[0].introRelease??0)>verse-.5);
      assert.deepEqual(sounding.map(ev=>Math.round(ev.notes[0].freq)),[305,228,242]);
    }
    assert.ok(Math.abs(n.duration-240/e.kitBpm)<1e-6);
    assert.ok(Math.abs(last.time+n.duration-verse)<1e-5);
    const pitch=(Math.round(12*Math.log2(n.freq/e.tone))+120)%12;
    assert.ok(e.studyLine.slice(0,2).every(row=>row.chord.tones.includes(pitch)));
    assert.notEqual(n.freq,intro.at(-2).notes[0].freq);
    if(options.seed===42)assert.deepEqual(intro.map(ev=>Math.round(ev.notes[0].freq)),[242,272,242,305,242,228,242]);
    if(!options.start) {
      assert.deepEqual(offline(recipe),score);
      const legacy={...recipe};
      delete legacy.vocalOpening;
      const quarters=offline(legacy);
      assert.deepEqual(quarters,run('short','recorded-ah',{...options,vocalOpening:false}).score);
      if (options.seed===42) {
        // The chosen take changed only the second pitch and three gates.
        const expected=structuredClone(quarters);
        const notes=expected.events.filter(ev=>ev.performer==='arpeggio').slice(0,7).map(ev=>ev.notes[0]);
        notes[1].freq=121*2**(14/12);
        for (const i of [0,3,5]) {
          notes[i].introRelease-=notes[i].duration;
          notes[i].duration*=2;
        }
        assert.deepEqual(score,expected);
      }
      delete legacy.vocalReleases;
      assert.deepEqual(offline(legacy),withoutReleases(quarters));
      delete legacy.quarterNotes;
      const prior=offline(legacy);
      const normalized=s=>s.events.map(ev=>ev.performer==='arpeggio' && ev.time<last.time-1e-5 ?
        {...ev,notes:[{...ev.notes[0],duration:60/e.kitBpm}]} : ev);
      assert.deepEqual(normalized(prior),withoutReleases(quarters).events);
      assert.notDeepEqual(prior.events,score.events);
      delete legacy.sevenNoteIntro;
      const old=offline(legacy);
      const rest=s=>s.events.filter(ev=>ev.performer!=='arpeggio'||ev.time>=verse-1e-5)
        .map(({id,...ev})=>ev);
      assert.deepEqual(rest(old),rest(score));
      if(options.seed===42)assert.equal(old.events.filter(ev=>ev.performer==='arpeggio'&&ev.time<verse).length,10);
    }
    for(const extra of [{duration:n.duration+.1},{introHold:false},{legato:false},{introHold:undefined}])
      assert.throws(()=>core.validateScore({...score,events:[{...last,notes:[{...n,...extra}]}]}));
    assert.throws(()=>core.validateScore({...score,version:80,events:[last]}));
    const first=intro[0];
    for (const introRelease of [-1,0,NaN,Infinity,8,'2'])
      assert.throws(()=>core.validateScore({...score,events:[{...first,notes:[{...first.notes[0],introRelease}]}]}));
    for (const version of [73,80]) assert.throws(()=>core.validateScore({...score,version,events:[first]}));
  }
});

test('Short keeps the ninth and seventh distinct in all three harmonies and vocal registers',()=>{
  for(const seed of [42,0,4,23,99]) for(const tone of [110,121,143,164,165,190,200]) {
    const e=new core.ArrivalStudyEnsemble({seed,tone,arrangement:'recorded-ah',now:0,vocalOpening:'ninth-seventh'});
    const [home,verse]=e.studyLine, tones=home.chord.tones;
    const notes=home.arpeggio.map(({note})=>Math.round(12*Math.log2(note.freq/tone)));
    const degrees=notes.map(n=>(120+n)%12);
    assert.notEqual(notes[0],home.original);
    assert.ok(notes.every((n,i)=>!i || (n!==notes[i-1] && Math.abs(n-notes[i-1])<=7)));
    assert.ok([0,2,3,4].every(i=>tones.slice(0,3).includes(degrees[i])));
    assert.equal(degrees[1],tones[4]);
    assert.equal(degrees[5],tones[3]);
    assert.equal(degrees[6],verse.chord.tones.includes(0)?0:tones[4]);
    assert.ok(verse.chord.tones.includes(degrees[6]));
    assert.ok(notes[6]>notes[5]);
  }
});

test('Short can sing three beats on the same three notes with identical release endpoints',()=>{
  for(const seed of [42,0,4]) {
    const {score,arps,recipe,e}=run('short','recorded-ah',{seed,vocalOpening:'sustained'});
    assert.equal(recipe.vocalOpening,'sustained');
    assert.deepEqual(offline(recipe),score);
    const base=run('short','recorded-ah',{seed,vocalOpening:'ninth-seventh'});
    for (const i of [0,3,5]) {
      const n=arps[i].notes[0], original=base.arps[i].notes[0], beat=60/e.kitBpm;
      assert.ok(Math.abs(n.duration-3*beat)<1e-8);
      assert.ok(Math.abs(n.introRelease-original.introRelease+beat)<1e-8);
      n.duration=original.duration;
      n.introRelease=original.introRelease;
    }
    assert.deepEqual(score,base.score);
  }
});

test('Short accepts held two- and three-beat vowels in a recorded opening without extending its release window',()=>{
  const {score,arps}=run('short','recorded-ah');
  const event=arps[0], n=event.notes[0], beat=60/n.bpm;
  const check=(beats,release,version=79)=>core.validateScore({...score,version,
    events:[{...event,notes:[{...n,duration:beats*beat,introRelease:release*beat}]}]});
  assert.equal(check(2,13).events[0].notes[0].duration,2*beat);
  assert.throws(()=>check(2,13.01));
  assert.equal(check(3,12).events[0].notes[0].duration,3*beat);
  assert.throws(()=>check(3,12.01));
  assert.throws(()=>check(4,1));
  assert.throws(()=>check(1.5,2));
  for (const version of [73,75,77,80]) assert.throws(()=>check(2,2,version));
});

test('only the homecoming gets half-time kicks, with no snare or pickups before the two clear bars',()=>{
  for (const seed of [42,0,4]) for (const start of [0,1797963467.6328]) {
    const {e,score,recipe}=run('short','arrival',{start,seed,step:.4});
    const select=kind=>score.events.filter(ev=>ev.notes[0].kind===kind);
    const bells=select('bell'), beat=60/e.kitBpm, home=bells.at(-1).time;
    const kicks=select('kick'),snare=select('snare'),hats=select('hat');
    assert.equal(e.members.size,0);
    assert.equal(kicks.length,172);
    assert.ok(kicks.slice(0,160).every((k,i)=>Math.abs(k.time-bells[1].time-i*beat)<1e-5));
    assert.ok(kicks.slice(160).every((k,i)=>Math.abs(k.time-home-i*2*beat)<1e-5));
    assert.equal(recipe.snareFreeTurn,true);
    assert.ok(snare.length>0 && snare.every(s=>s.time<home-1e-5));
    if (!start) {
      const prior={...recipe};
      delete prior.snareFreeTurn;
      const legacy=offline(prior);
      const backbeat=ev=>ev.notes[0].kind==='snare' && ev.time>=home-1e-5;
      assert.equal(legacy.events.filter(backbeat).length,8);
      const withoutId=({id,...ev})=>ev;
      assert.deepEqual(score.events.map(withoutId),legacy.events.filter(ev=>!backbeat(ev)).map(withoutId));
      assert.deepEqual(offline(recipe),score);
    }
    assert.ok(hats.some(h=>h.time>home && h.notes[0].open));
    assert.ok(kicks.at(-1).notes[0].windowGain<.5);
    assert.equal(select('kit-stop').length,1);
    assert.ok(Math.abs(select('kit-stop')[0].time-home-24*beat)<1e-5);
    assert.ok([...kicks,...snare,...hats].every(h=>h.time<home+24*beat));
  }
});

test('Short uses the Long open-hat groove only under the final six half-time bars',()=>{
  for (const seed of [0,4,42]) {
    const {score,recipe,e}=run('short','recorded-ah',{seed});
    assert.equal(recipe.openFinalHats,true);
    assert.equal(recipe.ringFinalHat,true);
    const prior={...recipe};
    delete prior.ringFinalHat;
    const closed=offline(prior);
    delete prior.openFinalHats;
    const old=offline(prior);
    const beat=60/e.kitBpm, home=score.events.filter(ev=>ev.notes[0].kind==='bell').at(-1).time;
    const finalHat=ev=>ev.notes[0].kind==='hat' && ev.time>=home-1e-6;
    const rest=s=>s.events.filter(ev=>!finalHat(ev)).map(({id,...ev})=>ev);
    assert.deepEqual(rest(score),rest(old));
    assert.equal(old.events.filter(ev=>finalHat(ev) && ev.notes[0].open).length,2);
    assert.deepEqual(offline(recipe),score);
    const hats=score.events.filter(finalHat);
    const at=step=>hats.find(h=>Math.abs(h.time-home-step*beat)<1e-6);
    assert.equal(hats.filter(h=>h.notes[0].open).length,23);
    for (let i=0;i<23;i++) {
      assert.equal(at(i).notes[0].open,false);
      const offbeat=at(i+.5).notes[0];
      assert.equal(offbeat.open,true);
      assert.ok(offbeat.duration>.5*beat && offbeat.velocity<=.4);
    }
    assert.ok(hats.some(e=>e.notes[0].velocity<.23));
    assert.ok(hats.every(e=>e.hatResidue));
    assert.equal(hats.at(-1),at(22.5));
    assert.equal(hats.at(-1).notes[0].duration,Math.min(beat,.5));
    const stop=score.events.find(e=>e.notes[0].kind==='kit-stop');
    assert.ok(hats.at(-1).time+hats.at(-1).notes[0].duration<stop.time);
    const oldHats=closed.events.filter(finalHat);
    assert.equal(oldHats.at(-1).notes[0].open,false);
    assert.ok(Math.abs(oldHats.at(-1).time-home-23*beat)<1e-6);
    assert.deepEqual(hats.slice(0,-1),oldHats.slice(0,hats.length-1));
    assert.deepEqual(rest(closed),rest(score));
    assert.ok(hats.at(-1).notes[0].windowGain<.5);
  }
});

test('dotted scores require a valid tempo for each echo',()=>{
  const {score,arps}=run('short','dotted');
  const event=arps[0];
  for (const bpm of [undefined,0,109,121.5,131,Infinity,'115']) {
    assert.throws(()=>core.validateScore({...score,events:[{...event,notes:[{...event.notes[0],bpm}]}]}));
  }
});

for (const length of ['short','long']) {
  test(length+' sung ah changes only the arpeggio sound in Play, Save and Export',()=>{
    for (const options of [{},{seed:4,players:1,drums:false,tone:200}]) {
      const saw=run(length,length==='short'?'arrival':'connected',options);
      const ah=run(length,'cathedral-ah',options);
      assert.equal(ah.recipe.arrangement,'cathedral-ah');
      assert.equal(ah.score.version,length==='short'?75:76);
      assert.ok(ah.arps.length>0);
      assert.deepEqual({...withoutReleases(ah.score),version:saw.score.version},saw.score);
      assert.deepEqual(offline(ah.recipe),ah.score);
    }
  });
}

for (const length of ['short','long']) {
  test(length+' recorded ah shares the saw score outside its opening and matches the export',()=>{
    for (const options of [{}, {seed:0,players:2,drums:false,tone:110}, {seed:4,tone:200}]) {
      const saw=run(length,length==='short'?'arrival':'connected',options);
      const {score,arps,recipe}=run(length,'recorded-ah',options);
      assert.equal(recipe.arrangement,'recorded-ah');
      assert.equal(score.version,length==='short'?79:80);
      const prior=length==='short'?offline({...recipe,vocalOpening:false}):score;
      assert.deepEqual(withoutReleases(prior),{...saw.score,version:score.version});
      const rest=s=>s.events.filter(e=>e.notes[0].introRelease===undefined && !e.notes[0].introHold);
      assert.deepEqual(rest(score),rest(prior));
      assert.deepEqual(offline({...recipe,drumMix:2}),{...score,drumMix:2});
      const sustained=arps.find(e=>e.notes[0].legato);
      assert.ok(sustained);
      sustained.notes[0].answerHz=242;
      assert.throws(()=>core.validateScore(score),/supported Open Air score/);
    }
  });

  test(length+' layered ah holds the score, delaying a chord tone only on selected long vowels',()=>{
    for (const options of [{},{seed:0,players:2,drums:false,tone:110},{seed:4,tone:200}]) {
      const plain=run(length,'cathedral-ah',options);
      const {score,arps,recipe,e}=run(length,'layered-ah',options);
      assert.equal(recipe.arrangement,'layered-ah');
      assert.equal(score.version,length==='short'?77:78);
      assert.deepEqual(offline(recipe),score);
      const without=JSON.parse(JSON.stringify({...score,version:plain.score.version},
        (key,value)=>key==='answerHz'?undefined:value));
      assert.deepEqual(without,plain.score);
      const answers=arps.filter(ev=>ev.notes[0].answerHz!==undefined);
      assert.ok(answers.length>0 && answers.length<arps.length);
      if (length==='short') assert.equal(arps.at(-1).notes[0].answerHz,undefined);
      for (const {arpeggio,at} of e.studyLine) for (const {note,offset} of arpeggio || []) {
        if (note.answerHz===undefined) continue;
        assert.ok(note.legato && note.duration>=60/note.bpm);
        const pitch=Math.round(12*Math.log2(note.answerHz/e.tone));
        const delta=Math.abs(Math.round(12*Math.log2(note.answerHz/note.freq)));
        assert.ok([3,4,5,7,8,9].includes(delta));
        const rows=e.studyLine.filter(r=>r.at<at+offset+note.duration-1e-6 &&
          r.at+r.span>at+offset+1e-6);
        assert.ok(rows.length>0 && rows.every(r=>r.chord.tones.includes((pitch+120)%12)));
      }
      const a=answers[0];
      for(const extra of [{answerHz:NaN},{answerHz:400},{legato:false}]) {
        assert.throws(()=>core.validateScore({...score,events:[{...a,notes:[{...a.notes[0],...extra}]}]}));
      }
      assert.throws(()=>core.validateScore({...score,version:plain.score.version}));
    }
  });
}
