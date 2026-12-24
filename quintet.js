/* Compose one ordinary take for the five instrument controls. The core owns
 * all notes, voicings, envelopes, drum windows and arrangement choices. */
(function (root) {
  'use strict';
  const core = typeof module === 'object' ? require('./modular-core.js') : root.OpenModular;
  const characters = { Luminous: 'Bright', 'Cool Dorian': 'Cool', 'Borrowed light': 'Bittersweet' };
  const draw = () => crypto.getRandomValues(new Uint32Array(1))[0];

  function planner(duration, seed, tone = 121) {
    const Planner = duration === 'short' ? core.ArrivalStudyEnsemble : core.ConnectedStudyEnsemble;
    return new Planner({ seed, tone, now: 0, arrangement: 'recorded-ah', halfTimeBass: true });
  }

  function compose(study, duration, members) {
    // Four internal streams supply the bell and organ voicing. Bass and voice
    // follow the harmony. These streams are independent of the five mix buses.
    members.slice(0, 4).forEach((seed, i) => study.join('w' + i, { seed, length: duration, now: 0 }));
    study.join('d', { role: 'drummer', seed: members[4], length: duration, level: 1, now: 0 });
    let tick = 0;
    while (study.members.size && tick <= core.SCORE_SECONDS * 5) study.plan(tick++ / 5);
    if (study.members.size) throw Error('The performance did not finish. Please try another take.');
    const score = core.validateScore({ ...study.snapshot(tick / 5), drumMix: core.DRUM_MIX });
    const params = new URLSearchParams({ take: [score.seed, ...members].join('.'), duration });
    return { score, character: characters[study.route.name], duration, search: '?' + params };
  }

  function fresh(character, duration, previous, random = draw) {
    // Select by the planner's own harmonic route without changing its random stream.
    for (let tries = 0; tries < 100; tries++) {
      const seed = random();
      if (seed === previous) continue;
      const study = planner(duration, seed);
      if (characters[study.route.name] === character)
        return compose(study, duration, Array.from({ length: 5 }, () => random()));
    }
    throw Error('No matching take was found. Please try again.');
  }

  function fromLink(search) {
    const params = new URLSearchParams(search);
    const value = params.get('take');
    if (value === null) return null;
    if (!/^\d{1,10}(?:\.\d{1,10}){0,5}$/.test(value)) throw Error('Invalid take link.');
    const [seed, ...members] = value.split('.').map(Number);
    if ((members.length && members.length !== 5) || [seed, ...members].some(n => n > 0xffffffff))
      throw Error('Invalid take link.');
    const duration = params.get('duration') === 'long' ? 'long' : 'short';
    // Compact audition links use the same roster for every ensemble seed.
    return compose(planner(duration, seed), duration, members.length ? members : [81, 217, 353, 489, 91]);
  }

  function fromScore(input) {
    const score = core.validateScore(input);
    if (![79, 80].includes(score.version)) throw Error('Open earlier arrangements in the studio.');
    const duration = score.version === 79 ? 'short' : 'long';
    const study = planner(duration, score.seed, score.tone);
    return { score, character: characters[study.route.name], duration };
  }

  const api = Object.freeze({ fresh, fromLink, fromScore });
  if (typeof module === 'object') module.exports = api;
  else root.OpenAir = api;
})(globalThis);
