// Historical format 8 export fixture, shared by browser and lifecycle checks.
module.exports = () => {
  const bell = (time, shape, attack, duration, freq = 200, performer = 'a') => ({
    time, performer, seed: 81, notes: [{ kind: 'bell', freq, duration, volume: 0.25,
      tension: 0.12, instability: 0.12, production: { brightness: 0.5, panStart: 0, panEnd: 0 },
      envelope: { shape, attack, decay: shape === 'swell-short' ? 0.2 : duration - attack,
        ...(shape === 'original' ? {} : { curve: 'continuous' }) } }]
  });
  const score = { format: 'open-modular', version: 8, seed: 42, tone: 121, events: [
    bell(2, 'swell-short', 5, 9), bell(35, 'swell-long', 5, 60),
    { time: 74, performer: 'a', seed: 67, notes: [{ kind: 'bass', freq: 66, duration: 28,
      volume: 0.22, tension: 0, instability: 0, production: { brightness: 0.2, panStart: 0, panEnd: 0 },
      envelope: { shape: 'bass-swell', attack: 4, decay: 24 } }] }
  ] };
  // Repeated four-note major ninth voicings overlap their own long decays and bass.
  for (const time of [80, 96]) for (let i = 0; i < 4; i++)
    score.events.push(bell(time, 'original', 0.01, 45, 132 * 2 ** ([4, 7, 11, 14][i] / 12), 'w' + i));
  return score;
};
