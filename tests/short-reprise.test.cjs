const test = require('node:test');
const assert = require('node:assert/strict');
const quintet = require('../quintet');
const arrange = quintet.arrangeShort;

test('Recorded Short preserves every bell and the intro, adds pickups, bass syncopation, harmony, a breath and a reprise',()=>{
  const characters = new Set();
  for (let seed=35;seed<51;seed++) {
    const {score,character}=quintet.fromLink('?take='+seed);
    characters.add(character);
    const groups=score.events.map(e=>({time:e.time,notes:e.notes.map(n=>({...n,time:e.time,
      recorded:n.kind==='arpeggio',airSeed:e.seed}))}));
    const lead=()=>groups.flatMap(g=>g.notes).filter(n=>n.recorded);
    const original=structuredClone(lead());
    const bells=groups.flatMap(g=>g.notes).filter(n=>n.kind==='bell');
    const originalBells=structuredClone(bells);
    const firstVerse=structuredClone(groups.filter(g=>g.time<20));
    const {gap,end}=arrange(groups,score);
    const beat=60/original[0].bpm;
    assert.ok(Math.abs(end-gap-beat)<1e-6);
    assert.ok(!groups.some(g=>g.time>gap-.0001&&g.time<end-.0001));
    assert.deepEqual(lead().filter(n=>!n.pickup && n.time<end-16*4*beat-.001),
      original.filter(n=>n.time<end-16*4*beat-.001));
    const pitches=notes=>notes.map(n=>n.freq);
    const all=groups.flatMap(g=>g.notes);
    const revised=all.filter(n=>n.kind==='bell');
    assert.deepEqual(revised,originalBells);
    assert.deepEqual(groups.filter(g=>g.time<20),firstVerse);
    assert.deepEqual(lead().slice(0,7),original.slice(0,7));
    const pickups=lead().filter(n=>n.pickup);
    assert.equal(pickups.length,8);
    for(const tag of ['first','second','final']) {
      const notes=pickups.filter(n=>n.pickup===tag && !n.sliceOf);
      assert.deepEqual(pitches(notes),[original[0].freq,original[2].freq]);
      assert.ok(Math.abs(notes[1].time-notes[0].time-beat)<.0001);
      if(tag==='final') assert.ok(notes[1].time+notes[1].duration<gap);
    }
    const cuts=pickups.filter(n=>n.sliceOf);
    assert.equal(cuts.length,2);
    assert.ok(cuts.every(n=>n.pickup==='second' && n.duration<n.sliceOf && n.airSeed===original[2].airSeed));
    assert.ok(Math.abs(cuts[1].time-cuts[0].time-beat/4)<.0001);
    const bass=all.filter(n=>n.kind==='bass');
    assert.equal(bass.length,48);
    for(const i of [3,20,38]) {
      assert.equal(bass[i+1].freq,2*bass[i].freq);
      assert.ok(Math.abs(bass[i+1].time-bass[i].time-2.5*beat)<.001);
      assert.ok(Math.abs(bass[i+2].time-bass[i].time-3.5*beat)<.001);
    }
    assert.ok(bass.every((n,i)=>!i || n.time+.0001>=bass[i-1].time+bass[i-1].duration));
    assert.ok(Math.abs(bass.at(-1).duration-8*beat)<.001);
    assert.ok(groups.every((g,i)=>!i || g.time>=groups[i-1].time));
    assert.deepEqual(pitches(lead().slice(-4)),pitches(original.slice(0,4)));
    assert.ok(lead().at(-1).time-lead().at(-4).time>original[3].time-original[0].time);
    assert.deepEqual(lead().filter(n=>!n.legato),original.filter(n=>!n.legato));
    for (const [at,count] of [[end-64*beat,2],[end,3]]) {
      const voices=lead().filter(n=>Math.abs(n.time-at)<.08);
      assert.equal(new Set(pitches(voices)).size,count);
      assert.ok(voices.slice(1).every(n=>n.volume<voices[0].volume));
    }
    assert.equal(arrange(groups,{...score,version:80}),null);
  }
  assert.equal(characters.size,3);
});
