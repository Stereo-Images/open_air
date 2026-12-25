const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { fresh, fromLink, fromScore } = require('../quintet.js');
const core = require('../modular-core.js');

test('the ordinary Bright Short draw and the listening link reproduce the four-note opening', () => {
  const draws = [42, 81, 217, 353, 489, 91];
  const take = fresh('Bright', 'short', undefined, () => draws.shift());
  assert.equal(draws.length, 0);
  assert.deepEqual(take, fromLink('?take=42'));
  assert.deepEqual(fromLink(take.search), take);
  const { score } = take;
  assert.equal(score.events.length, 589);
  assert.equal(score.version, 79);
  assert.equal(score.drumMix, 2);
  // Pin every event in the new Short, including the opening and final open hat.
  // Browser and Node math libraries can differ in their last floating-point
  // bits. Normalize for the fixture only. Never round the score being played.
  const marks = score.events.filter(e => e.notes[0].halfTimeBass);
  assert.equal(marks.length, 6);
  for (const [bar, event] of marks.entries()) {
    assert.equal(event.notes[0].kind, 'kick');
    assert.ok(Math.abs(event.time - (2.2 + (48 + bar) * 240 / 121)) < 1e-7);
  }
  // Check both the new take and the earlier saved recipe.
  const fingerprint = input => createHash('sha256').update(JSON.stringify(input, (key, value) => {
    if (key === 'halfTimeBass') return undefined;
    return typeof value === 'number' ? Number(value.toFixed(9)) : value;
  })).digest('hex');
  assert.equal(fingerprint(score),'4e06768f526ccdf9eb08f2a7d41490dff6c2ed485fa6274f808f3677a4f357b4');
  const earlier = new core.ArrivalStudyEnsemble({seed:42, tone:121, now:0, arrangement:'recorded-ah',
    vocalOpening:'ninth-seventh', halfTimeBass:true});
  [81,217,353,489].forEach((seed,i)=>earlier.join('w'+i,{seed,length:'short',now:0}));
  earlier.join('d',{seed:91,role:'drummer',length:'short',level:1,now:0});
  for(let i=0; earlier.members.size && i<1000; i++) earlier.plan(i/5);
  const archived = core.validateScore({...earlier.snapshot(200),drumMix:core.DRUM_MIX});
  assert.equal(fingerprint(archived),
    '85d428a68ea0975ed8ee358945bb62a951176df2350c797b2e3ea323face9429');
  const kick = score.events.find(e => e.notes[0].kind === 'kick');
  const voice = score.events.filter(e => e.time < kick.time && e.notes[0].kind === 'arpeggio');
  assert.equal(voice.length, 7);
  assert.ok(Math.abs(kick.time - 18.067768595) < 1e-8);
  const loaded = fromScore(JSON.parse(JSON.stringify(score)));
  assert.equal(loaded.character, 'Bright');
  assert.equal(loaded.duration, 'short');
  assert.deepEqual(loaded.score, score);
});

test('all six choices use ordinary harmonic routes, preserve the roster and draw another take', () => {
  const examples = [
    ['Bright', 'Luminous', 42, 1077],
    ['Cool', 'Cool Dorian', 75, 287],
    ['Bittersweet', 'Borrowed light', 47, 381]
  ];
  for (const [character, route, short, long] of examples) {
    for (const [duration, seed] of [['short', short], ['long', long]]) {
      const Planner = duration === 'short' ? core.ArrivalStudyEnsemble : core.ConnectedStudyEnsemble;
      const reference = fromLink('?take=' + seed + '&duration=' + duration);
      assert.equal(reference.character, character);
      assert.equal(reference.score.version, duration === 'short' ? 79 : 80);
      const rng = core.random(seed);
      let first = true;
      const next = fresh(character, duration, seed, () => {
        if (first) { first = false; return seed; }
        return Math.floor(rng() * 4294967296);
      });
      assert.notEqual(next.score.seed, seed);
      assert.equal(next.duration, duration);
      for (const {score} of [reference, next]) {
        if (duration === 'short') {
          const call = score.events.filter(e => e.performer === 'arpeggio').slice(0, 4);
          const pitches = call.map(e => Math.round(12 * Math.log2(e.notes[0].freq / score.tone)));
          assert.deepEqual(pitches.map(n => (n + 120) % 12),
            character === 'Cool' ? [10, 9, 0, 2] : [0, 11, 2, 4]);
          assert.deepEqual(pitches.map(n => n - pitches[0]), [0, -1, 2, 4]);
        }
        const bars = score.events.filter(e => e.notes[0].halfTimeBass);
        assert.ok(duration === 'long' ? bars.length > 6 : bars.length === 6);
        const beat = 60 / bars[0].notes[0].bpm;
        for (const [i, event] of bars.entries()) {
          assert.ok(Math.abs(event.time - bars[0].time - i * 4 * beat) < 1e-6);
          const kicks = score.events.filter(e => e.notes[0].kind === 'kick' &&
            e.time >= event.time - 1e-6 && e.time < event.time + 4 * beat - 1e-6);
          assert.equal(kicks.length, 2);
          assert.ok(Math.abs(kicks[1].time - event.time - 2 * beat) < 1e-6);
        }
      }
      assert.equal(next.character, character);
      assert.equal(new Planner({ seed: next.score.seed, now: 0, tone: 121, arrangement: 'recorded-ah' }).route.name, route);
      assert.deepEqual(fromLink(next.search), next);
      assert.deepEqual(core.validateScore(next.score), next.score);
    }
  }
});

test('malformed take links and unsupported imports never silently change the composition', () => {
  assert.equal(fromLink(''), null);
  for (const link of ['?take=', '?take=-1', '?take=4294967296', '?take=1.2', '?take=1.2.3.4.5.6.7'])
    assert.throws(() => fromLink(link), /Invalid take/);
  assert.throws(() => fromScore({ version: 99 }));
});
