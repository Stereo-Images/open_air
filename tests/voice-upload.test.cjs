const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { analyse, read } = require('../voice-upload.js');
const { fromLink } = require('../quintet.js');

// Repeat a period from the existing bank. No personal recordings in fixtures.
const source = fs.readFileSync(require.resolve('../recorded-ah.js'), 'utf8');
const cycle = JSON.parse(source.match(/cycles:\s*\[\s*(\[[^\]]+\])/)[1]);
const sr = 16000;
function vector(period, gain = 1) {
  return Float32Array.from({ length: sr * 2 }, (_, i) =>
    i < sr * .15 || i > sr * 1.8 ? 0 : gain * cycle[Math.floor((i % period) * 64 / period)] / 8192);
}

test('a stable vowel yields 11 phase-aligned, level-matched cycles without retaining raw audio', () => {
  for (const period of [40, 80, 160]) {
    const input = vector(period);
    const copy = input.slice();
    const result = analyse(input, sr);
    assert.deepEqual(Object.keys(result), ['bank']);
    const [{ hz, cycles }] = result.bank;
    assert.ok(Math.abs(hz - sr / period) < 5);
    assert.equal(cycles.length, 11);
    for (const row of cycles) {
      assert.equal(row.length, 64);
      assert.ok(Math.abs(Math.sqrt(row.reduce((s, x) => s + x*x, 0) / 64) - 2048) < 1);
      assert.ok(row.reduce((sum, x, i) => sum + x * cycles[0][i], 0) > 0);
    }
    assert.deepEqual(input, copy);
    assert.deepEqual(analyse(vector(period, .25), sr), result);
  }
});

test('invalid, unpitched and oversized files fail before any voice can be applied', async () => {
  assert.throws(() => analyse(new Float32Array(sr), sr), /quiet/);
  assert.throws(() => analyse(new Float32Array(sr * .9), sr), /at least one second/);
  assert.throws(() => analyse(new Float32Array(sr * 16), sr), /15 seconds/);
  const bad = vector(80);
  bad[100] = NaN;
  assert.throws(() => analyse(bad, sr), /Invalid audio/);
  const click = new Float32Array(sr * 2);
  click[sr] = 1;
  assert.throws(() => analyse(click, sr), /No steady/);
  for (const size of [0, 15 * 1024 * 1024 + 1]) await assert.rejects(read({ size }), /15 MB/);
});

test('audition, activation and reset keep the same written notes in Short and Long', () => {
  const window = {};
  vm.runInNewContext(source, window);
  const ctx = {
    createBuffer(channels, length) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { data, getChannelData: i => data[i] };
    }
  };
  const first = analyse(vector(80), sr).bank;
  const second = analyse(vector(40), sr).bank;
  for (const duration of ['short', 'long']) {
    const { score } = fromLink('?take=42&duration=' + duration);
    const original = JSON.stringify(score);
    const note = score.events.find(e => e.performer === 'arpeggio').notes[0];
    const render = bank => window.OpenAirVoice(ctx, note, () => .5, bank).data;
    const baseline = render();
    const audition = render(first);
    assert.notDeepEqual(audition, baseline);
    assert.deepEqual(render(), baseline);
    window.OpenAirVoiceSource.set(first);
    assert.deepEqual(render(), audition);
    assert.notDeepEqual(render(second), audition);
    assert.deepEqual(render(), audition);
    const rms = data => {
      const n = Math.ceil(note.duration * 24000);
      let sum = 0;
      for (const channel of data) for (let i = 0; i < n; i++) sum += channel[i] ** 2;
      return Math.sqrt(sum / n);
    };
    assert.ok(Math.abs(rms(baseline) - rms(audition)) < 1e-8);
    window.OpenAirVoiceSource.reset();
    assert.deepEqual(render(), baseline);
    assert.equal(JSON.stringify(score), original);
  }
});

test('auto-selection favors stable takes, retains distinct pitches and aligns their phases', () => {
  const { recommend, bankFor } = require('../voice-upload.js');
  const [low] = analyse(vector(80), sr).bank;
  const near = { ...low, hz: low.hz * 1.02, quality: low.quality - .05 };
  const high = { ...low, hz: low.hz * 1.5, cycles: low.cycles.map(r => r.slice(7).concat(r.slice(0, 7))) };
  const entries = [near, high, low];
  const copy = JSON.stringify(entries);
  assert.deepEqual(recommend(entries), [low, high]);
  const bank = bankFor([high, low]);
  assert.equal(bank.length, 2);
  assert.deepEqual(bank[1].cycles, bank[0].cycles);
  assert.equal(JSON.stringify(entries), copy);
});

test('midpoints interpolate timbre in log pitch and outlying notes retain the closest voice', () => {
  const window = {};
  vm.runInNewContext(source, window);
  const ctx = {
    createBuffer(channels, length) {
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { data, getChannelData: i => data[i] };
    }
  };
  const low = analyse(vector(80), sr).bank[0];
  const high = analyse(vector(40), sr).bank[0];
  const mid = Math.sqrt(low.hz * high.hz);
  const mean = { hz: mid, cycles: low.cycles.map((row, k) =>
    row.map((x, i) => (x + high.cycles[k][i]) / 2)) };
  const sound = (freq, bank) => window.OpenAirVoice(ctx,
    { freq, duration: .16, volume: .05, pan: 0, legato: true }, () => .5, bank).data;
  for (const [freq, expected] of [[130, low], [low.hz, low], [mid, mean], [high.hz, high], [500, high]]) {
    const mixed = sound(freq, [low, high]);
    const reference = sound(freq, [expected]);
    for (let c = 0; c < 2; c++) {
      let delta = 0;
      for (let i = 0; i < mixed[c].length; i++) delta = Math.max(delta, Math.abs(mixed[c][i] - reference[c][i]));
      assert.ok(delta < 1e-7, 'interpolation at ' + freq);
    }
  }
  assert.notDeepEqual(sound(mid, [low, high]), sound(mid, [low]));
  assert.notDeepEqual(sound(mid, [low, high]), sound(mid, [high]));
});

test('closer Short vowels preserve the note level and leave the source and short articulations intact', () => {
  const window = {};
  vm.runInNewContext(source, window);
  const bank = analyse(vector(160), sr).bank;
  const before = JSON.stringify(bank);
  const ctx = { createBuffer(channels, n) {
    const data = Array.from({length:channels},()=>new Float32Array(n));
    return {data, getChannelData:i=>data[i]};
  }};
  const render = (voiceFocus,legato=true) => window.OpenAirVoice(ctx,
    {duration:.6,pan:0,volume:.02,bpm:121,freq:242,legato,voiceFocus},()=>.5,bank).data;
  const rms = pair => Math.sqrt(pair.reduce((p,a)=>p+a.reduce((q,x)=>q+x*x,0),0)/pair[0].length);
  assert.equal(window.OpenAirVoiceSource.focused,true);
  window.OpenAirVoiceSource.setFocused(false);
  assert.equal(window.OpenAirVoiceSource.focused,false);
  assert.deepEqual(render(false,false),render(true,false));
  const a=render(false),b=render(true);
  assert.notDeepEqual(a,b);
  assert.ok(Math.abs(rms(a)-rms(b))<1e-9);
  assert.equal(JSON.stringify(bank),before);
  assert.deepEqual(render(false),a);
});
