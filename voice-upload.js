/* A local recording supplies just the pitched cycles used by recorded-ah.js.
 * Neither the file nor the decoded audio is retained in the instrument. */
(function (root) {
  'use strict';
  const times = [.015, .045, .082, .123, .157, .188, .237, .294, .371, .444, .516];
  const limits = { bytes: 15 * 1024 * 1024, seconds: 15 };

  function periodAt(data, start, frame, minLag, maxLag, floor) {
    let mean = 0, energy = 0;
    for (let i = 0; i < frame; i++) mean += data[start + i];
    mean /= frame;
    for (let i = 0; i < frame; i++) energy += (data[start + i] - mean) ** 2;
    if (Math.sqrt(energy / frame) < floor) return;

    // Normalized autocorrelation. Prefer the first strong peak to a multiple
    // of the fundamental period, then interpolate to sub-sample resolution.
    const corr = new Float32Array(maxLag + 1);
    for (let lag = minLag; lag <= maxLag; lag++) {
      let dot = 0, power = 0;
      for (let i = 0; i < frame; i++) {
        const x = data[start + i] - mean, y = data[start + i + lag] - mean;
        dot += x * y;
        power += y * y;
      }
      corr[lag] = dot / Math.sqrt(Math.max(1e-20, energy * power));
    }
    const peaks = [];
    let best = 0;
    for (let i = minLag + 1; i < maxLag; i++) {
      if (corr[i] < .78 || corr[i] < corr[i-1] || corr[i] < corr[i+1]) continue;
      best = Math.max(best, corr[i]);
      peaks.push(i);
    }
    if (!peaks.length) return;
    const lag = peaks.find(i => corr[i] >= best - .075);
    const left = corr[lag-1], right = corr[lag+1];
    const offset = .5 * (left - right) / (left - 2 * corr[lag] + right || 1);
    const center = start + Math.floor(frame / 2);
    // An otherwise voiced frame can still contain a gap at the extraction point.
    let localMean = 0, localEnergy = 0;
    for (let i = 0; i < lag; i++) localMean += data[center + i];
    localMean /= lag;
    for (let i = 0; i < lag; i++) localEnergy += (data[center + i] - localMean) ** 2;
    if (Math.sqrt(localEnergy / lag) < floor) return;
    return { position: center, period: lag + Math.max(-.5, Math.min(.5, offset)), clarity: corr[lag] };
  }

  function stableFrames(input, sr, floor) {
    // Search at a reduced rate, then extract cycles from the original samples.
    const step = Math.max(1, Math.floor(sr / 12000)), rate = sr / step;
    const data = new Float32Array(Math.floor(input.length / step));
    for (let i = 0; i < data.length; i++) {
      let sum = 0;
      for (let j = 0; j < step; j++) sum += input[i * step + j];
      data[i] = sum / step;
    }
    const frame = Math.round(rate * .055), hop = Math.round(rate * .035);
    const minLag = Math.floor(rate / 550), maxLag = Math.ceil(rate / 65);
    const voiced = [];
    for (let start = 0; start + frame + maxLag < data.length; start += hop) {
      const found = periodAt(data, start, frame, minLag, maxLag, floor);
      if (found) voiced.push({ position: found.position * step, period: found.period * step, clarity: found.clarity });
    }
    let stable = [];
    for (let i = 0; i < voiced.length; i++) {
      let end = i + 1;
      while (end < voiced.length &&
        voiced[end].position - voiced[end-1].position <= hop * step * 1.6 &&
        Math.abs(Math.log2(voiced[end].period / voiced[i].period)) <= .10) end++;
      if (end - i > stable.length) stable = voiced.slice(i, end);
    }
    if (stable.length < 17)
      throw Error('No steady vowel found. Hold a comfortable “ah” for 3–5 seconds in a quiet room.');
    return stable;
  }

  function extractCycle(input, { position, period }, preceding) {
    const row = Array.from({ length: 64 }, (_, i) => {
      const x = position + i * period / 64, k = Math.floor(x);
      return input[k] + (input[k+1] - input[k]) * (x - k);
    });
    const mean = row.reduce((a, b) => a + b, 0) / 64;
    const centered = row.map(x => x - mean);
    const rms = Math.sqrt(centered.reduce((sum, x) => sum + x*x, 0) / 64);
    if (rms < .001) throw Error('The vowel is too quiet.');
    const normalized = centered.map(x => Math.round(x * 2048 / rms));
    if (!preceding) return normalized;

    // Align adjacent cycles so the crossfade does not cancel the vowel.
    let best = -Infinity, shift = 0;
    for (let s = 0; s < 64; s++) {
      let dot = 0;
      for (let i = 0; i < 64; i++) dot += preceding[i] * normalized[(i + s) & 63];
      if (dot > best) { best = dot; shift = s; }
    }
    return normalized.map((_, i) => normalized[(i + shift) & 63]);
  }

  function analyse(input, sr) {
    if (!(sr >= 8000) || input.length < sr) throw Error('Record a sustained “ah” for at least one second.');
    if (input.length > sr * limits.seconds) throw Error('Choose a recording up to 15 seconds.');
    let peak = 0;
    for (const value of input) {
      if (!Number.isFinite(value)) throw Error('Invalid audio.');
      peak = Math.max(peak, Math.abs(value));
    }
    if (peak < .002) throw Error('The recording is too quiet. Try again closer to the microphone.');
    const stable = stableFrames(input, sr, Math.max(.0015, peak * .065));
    const periods = stable.map(x => x.period).sort((a, b) => a - b);
    const period = periods[Math.floor(periods.length / 2)];
    const cycles = [];
    for (const t of times) {
      const target = stable[0].position + t * sr;
      const closest = stable.reduce((a, b) => Math.abs(a.position - target) < Math.abs(b.position - target) ? a : b);
      cycles.push(extractCycle(input, closest, cycles.at(-1)));
    }
    // A suggestion for competing recordings at nearly the same pitch. Favor
    // periodicity and stability. A longer file or louder voice needn't win.
    const quality = stable.reduce((sum, frame) =>
      sum + frame.clarity - Math.abs(Math.log2(frame.period / period)), 0) / stable.length;
    return { bank: [{ hz: sr / period, cycles, quality }] };
  }

  const nearby = (a, b) => Math.abs(Math.log2(a.hz / b.hz)) < 1 / 12;
  function recommend(entries) {
    const picks = [];
    for (const entry of [...entries].sort((a, b) => b.quality - a.quality)) {
      if (!picks.some(other => nearby(other, entry))) picks.push(entry);
    }
    return picks.sort((a, b) => a.hz - b.hz);
  }

  function bankFor(entries) {
    // Rotate each register as a unit so blending preserves the vowel's time
    // evolution. Only the cycle data and pitch enter the audio engine.
    const bank = [];
    for (const { hz, cycles } of [...entries].sort((a, b) => a.hz - b.hz)) {
      const lower = bank.at(-1);
      if (!lower) { bank.push({ hz, cycles }); continue; }
      let shift = 0, best = -Infinity;
      for (let s = 0; s < 64; s++) {
        let dot = 0;
        for (let k = 0; k < cycles.length; k++)
          for (let i = 0; i < 64; i++) dot += lower.cycles[k][i] * cycles[k][(i + s) & 63];
        if (dot > best) { best = dot; shift = s; }
      }
      bank.push({ hz, cycles: cycles.map(row => row.map((_, i) => row[(i + shift) & 63])) });
    }
    return bank;
  }

  async function read(file) {
    if (!file.size || file.size > limits.bytes) throw Error('Choose an audio file up to 15 MB.');
    // No live output, device permission, file URL or network connection.
    const context = new root.OfflineAudioContext(1, 1, 44100);
    let buffer;
    try {
      buffer = await context.decodeAudioData(await file.arrayBuffer());
    } catch {
      throw Error('This browser could not read the recording. Try a WAV file.');
    }
    if (buffer.duration > limits.seconds) throw Error('Choose a recording up to 15 seconds.');
    const mono = new Float32Array(buffer.length);
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const samples = buffer.getChannelData(c);
      for (let i = 0; i < mono.length; i++) mono[i] += samples[i] / buffer.numberOfChannels;
    }
    return analyse(mono, buffer.sampleRate).bank[0];
  }

  const api = Object.freeze({ analyse, read, nearby, recommend, bankFor });
  if (typeof module === 'object') module.exports = api;
  else root.OpenAirVoiceUpload = api;
})(globalThis);
