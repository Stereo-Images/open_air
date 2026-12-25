// --- START OF SCRIPT ---
/* ============================================================
   OPEN — v1
   - Lifecycle: bounded voice tracking, tail-aware completion, and cancellable
     teardown; retains the existing mobile background stop policy.
   - Music Updates Applied: 110Hz Floor/415.30Hz Ceiling, 
     0.20 runDensity cap, and Anti-Doubling FM math.
   - Export: live and offline rendering share a planned performance, including
     the live ending and the complete decay of its longest voice.
   ============================================================ */

(() => {
  "use strict";

  // --- ANTI-DOUBLING KILL SWITCH ---
  if (window.__OPEN_PLAYER_KILL__) {
    console.log("Open Player: Stopping previous instance...");
    window.__OPEN_PLAYER_KILL__();
  }

  let disposed = false;
  const removeListeners = [];
  const pendingRecordings = new Map();
  const cancelEncoders = new Set();
  const pendingDownloads = new Set();
  const idleTitle = document.title;
  let exportTitleTimer = null;
  let cancelToneDrag = () => {};
  function listen(target, type, handler, options) {
    if (!target || disposed) return;
    target.addEventListener(type, handler, options);
    removeListeners.push(() => target.removeEventListener(type, handler, options));
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    removeListeners.splice(0).forEach(remove => remove());
    stopAllManual(true);
    for (const cleanup of pendingRecordings.values()) cleanup();
    for (const cancel of [...cancelEncoders]) cancel();
    for (const cleanup of [...pendingDownloads]) cleanup();
    clearTimeout(exportTitleTimer);
    document.title = idleTitle;
    if (audioContext) {
      try { audioContext.close().catch(() => {}); } catch {}
      audioContext = null;
    }
    cachedImpulseBuffer = null;
    sessionSnapshot = null;
    bridgeAudioEl?.remove();
    bridgeAudioEl = null;
  }
  window.__OPEN_PLAYER_KILL__ = dispose;

  const STATE_KEY = "open_player_settings"; // schema-stable key: don't tie this to the script version
  // Bump when musical planning or synthesis changes. UI-only releases keep this
  // version; unknown versions must never silently play with a different engine.
  // Engine 2 is reserved for the separate tempo experiment. Musical engine
  // identifiers are independent of the public v1.0 release number.
  const ENGINE_VERSION = "3";
  const SUPPORTED_ENGINES = new Set(["1", ENGINE_VERSION]);

  function seedHex(seed) { return seed.toString(16).padStart(8, "0"); }

  function validateReplay(record) {
    if (!SUPPORTED_ENGINES.has(record.engine))
      throw new Error(`This performance needs engine ${record.engine || "(unspecified)"}; this player supports engines 1 and ${ENGINE_VERSION}.`);
    if (!/^[0-9a-f]{8}$/i.test(record.seed || ""))
      throw new Error("Enter an eight-character hexadecimal seed.");
    const tone = Number(record.tone), sampleRate = Number(record.sampleRate);
    if (!Number.isInteger(tone) || tone < 110 || tone > 200)
      throw new Error("The replay root tone must be a whole number from 110 to 200 Hz.");
    if (!["short", "long", "infinite"].includes(record.duration))
      throw new Error("The replay length must be short, long, or infinite.");
    if (record.sampleRate != null && (!Number.isInteger(sampleRate) || sampleRate < 3000 || sampleRate > 384000))
      throw new Error("The replay sample rate is invalid.");
    return { seed: parseInt(record.seed, 16), tone, duration: record.duration,
      engine: record.engine, sampleRate: record.sampleRate == null ? null : sampleRate };
  }

  function parseReplayQuery(params) {
    const keys = ["seed", "tone", "length", "engine", "rate"];
    if (keys.some(key => params.getAll(key).length !== 1))
      throw new Error("The replay link needs one seed, root tone, length, engine version, and sample rate.");
    return validateReplay({ seed: params.get("seed"), tone: params.get("tone"),
      duration: params.get("length"), engine: params.get("engine"), sampleRate: params.get("rate") });
  }

  function parseReplayInput(value) {
    const input = value.trim();
    if (/^https?:\/\//i.test(input)) {
      let url;
      try { url = new URL(input); } catch { throw new Error("The replay link is invalid."); }
      return parseReplayQuery(url.searchParams);
    }
    // A new export is its own compact replay record. Accept names with or
    // without .wav and browser download suffixes; keep seed/settings strict.
    const file = input.match(/^open-run-([0-9a-f]{8})-[0-9a-z]+-g([0-9]+)-([0-9]+)hz-(short|long|infinite)-([0-9]+)sr-[0-9]+(?: ?\([0-9]+\))?(?:\.wav)?$/i);
    if (file) return validateReplay({ seed: file[1], engine: file[2], tone: file[3],
      duration: file[4].toLowerCase(), sampleRate: file[5] });
    const legacy = input.match(/^open-run-([0-9a-f]{8})-[0-9a-z]+-[0-9]+(?: ?\([0-9]+\))?(?:\.wav)?$/i);
    const seed = legacy ? legacy[1] : input;
    if (!/^[0-9a-f]{8}$/i.test(seed))
      throw new Error("Paste an eight-character seed, an Open WAV filename, or a replay link.");
    // Older open-run names use engine 1 by convention. Bare seeds explore the
    // current engine; complete filenames and links always retain their version.
    return { ...validateReplay({ seed, engine: legacy ? "1" : ENGINE_VERSION,
      tone: $("tone")?.value ?? "110", duration: $("songDuration")?.value ?? "short" }),
      partial: true, legacy: !!legacy };
  }

  function replayLink(snapshot) {
    const url = new URL("player.html", window.location.href);
    url.search = new URLSearchParams({ seed: seedHex(snapshot.seed), tone: String(snapshot.tone),
      length: snapshot.duration, engine: snapshot.engine, rate: String(snapshot.sampleRate) }).toString();
    return url.href;
  }

  function exportFilename(snapshot, timestamp) {
    return `open-run-${snapshot.runId}-g${snapshot.engine}-${snapshot.tone}hz-${snapshot.duration}-${snapshot.sampleRate}sr-${timestamp}.wav`;
  }

  function replayStatus(message) {
    if (disposed) return;
    const status = $("replayStatus");
    if (status) status.textContent = message;
    announce(message);
  }

  function updateReplayControls() {
    if ($("replayLast")) $("replayLast").disabled = !sessionSnapshot;
    if ($("copyReplay")) $("copyReplay").disabled = !sessionSnapshot;
    if ($("exportWav")) $("exportWav").disabled = !sessionSnapshot || isExporting;
  }

  async function replayFromUI() {
    try {
      const record = parseReplayInput($("replayInput")?.value || "");
      await startPerformance(record);
    } catch (error) { replayStatus(error.message); }
  }

  async function replayLastPerformance() {
    if (disposed || !sessionSnapshot) return;
    const { seed, tone, duration, sampleRate, engine } = sessionSnapshot;
    // Start from the saved settings, rebuilding even an advanced Infinite run
    // from its seed. Edited controls and the Revisit field belong to other runs.
    return startPerformance({ seed, tone, duration, sampleRate, engine });
  }

  async function copyReplayLink() {
    if (disposed || !sessionSnapshot) return;
    const snapshot = sessionSnapshot, link = replayLink(snapshot);
    try {
      await navigator.clipboard.writeText(link);
      if (!disposed && snapshot === sessionSnapshot) {
        $("replayLinkFallback").hidden = true;
        replayStatus("Replay link copied.");
      }
    } catch {
      if (disposed || snapshot !== sessionSnapshot) return;
      const fallback = $("replayLink");
      $("replayLinkFallback").hidden = false;
      fallback.value = link;
      fallback.focus();
      fallback.select();
      replayStatus("Copy the selected replay link.");
    }
  }

  function loadReplayLink() {
    const params = new URLSearchParams(window.location.search);
    if (!["seed", "tone", "length", "engine", "rate"].some(key => params.has(key))) return;
    $("revisit").open = true;
    $("replayInput").value = window.location.href;
    try {
      const record = parseReplayQuery(params);
      applyControls({ tone: record.tone, songDuration: record.duration });
      replayStatus(`Seed ${seedHex(record.seed)} ready. Press Load & play to listen, or Play for a new performance.`);
    } catch (error) { replayStatus(error.message); }
  }

  // =========================
  // TUNING
  // =========================
  const MELODY_FLOOR_HZ   = 110.00; // A2 
  const MELODY_CEILING_HZ = 415.30; // G#4 
  const DRONE_FLOOR_HZ    = 87.31;  // F2
  const DRONE_GAIN_MULT   = 0.70;
  const MASTER_VOL        = 0.30;
  const REVERB_RETURN_LEVEL = 0.80;

  // Scheduler
  const LOOKAHEAD = 1.5;
  const SCHEDULER_INTERVAL_MS = 80;
  const MAX_EVENTS_PER_TICK = 900;

  // Global flag for mobile hard reset
  let closeCtxAfterStop = false;

  // =========================
  // UTILS
  // =========================
  const $ = (id) => document.getElementById(id);

  function clampFreqMin(freq, floorHz) {
    while (freq < floorHz) freq *= 2;
    return freq;
  }
  function clamp01(x) { return Math.max(0, Math.min(1, x)); }

  function announce(msg) {
    if (disposed) return;
    const live = $("playerStatus");
    if (!live) return;
    if (live._lastMsg === msg) return;
    live._lastMsg = msg;
    live.textContent = msg;
  }

  function isTypingTarget(el) {
    if (!el) return false;
    const tag = (el.tagName || "").toUpperCase();
    return (tag === "INPUT" && el.type !== "range") || tag === "TEXTAREA" || el.isContentEditable === true;
  }

  // =========================
  // DEVICE DETECTION
  // =========================
  function isPlayerPage() { return !!$("playNow"); }

  function isMobileDevice() {
    const ua = navigator.userAgent || "";
    const isBasicMobile = /iPhone|iPad|iPod|Android/i.test(ua);
    const isIPadOS = (navigator.maxTouchPoints > 0) && /Macintosh/i.test(ua);
    return isBasicMobile || isIPadOS;
  }

  // =========================
  // STATE & CONTROLS
  // =========================
  function loadState() { try { return JSON.parse(localStorage.getItem(STATE_KEY)); } catch { return null; } }
  function saveState(state) { try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch {} }

  function readControls() {
    return {
      songDuration: $("songDuration")?.value ?? "short",
      tone: $("tone")?.value ?? "110",
      updatedAt: Date.now()
    };
  }

  function applyControls(state) {
    const sd = $("songDuration");
    const tone = $("tone");

    if (sd) {
      const saved = state?.songDuration != null ? String(state.songDuration) : "short";
      const migrated = ({ "60": "short", "300": "short", "600": "long", "1800": "long" })[saved];
      const v = migrated || saved;
      sd.value = new Set(["short", "long", "infinite"]).has(v) ? v : "short";
    }

    let toneVal = 110;
    if (state?.tone != null) {
      const n = Number(state.tone);
      if (Number.isFinite(n)) toneVal = Math.max(110, Math.min(200, n));
    }
    if (tone) tone.value = String(toneVal);
    syncToneControl();
  }

  function syncToneControl() {
    const tone = $("tone");
    if (!tone) return;
    const value = Number(tone.value);
    if ($("hzReadout")) $("hzReadout").textContent = tone.value;
    tone.setAttribute("aria-valuetext", `${tone.value} hertz`);
    const angle = -135 + ((value - 110) / 90) * 270;
    $("toneDial")?.style.setProperty("--tone-angle", `${angle}deg`);
  }

  function toneChanged() {
    syncToneControl();
    saveState(readControls());
  }

  function initializeToneDial() {
    const tone = $("tone");
    if (!tone || !$("toneDial")) return;
    let drag = null;
    const finish = (event) => {
      if (!drag || (event?.pointerId != null && event.pointerId !== drag.id)) return;
      const id = drag.id;
      drag = null;
      if (tone.hasPointerCapture(id)) tone.releasePointerCapture(id);
    };
    cancelToneDrag = finish;
    removeListeners.push(finish);
    listen(tone, "pointerdown", (event) => {
      if (tone.disabled || drag || event.isPrimary === false || event.button !== 0) return;
      // Suppress the native horizontal range jump; keep its keyboard/AT behavior.
      event.preventDefault();
      tone.focus({ preventScroll: true });
      tone.setPointerCapture(event.pointerId);
      drag = { id: event.pointerId, y: event.clientY, value: Number(tone.value) };
    });
    listen(tone, "pointermove", (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      if (tone.disabled) { finish(event); return; }
      event.preventDefault();
      // Two vertical CSS pixels per hertz, clamped to the existing tone range.
      const value = Math.max(110, Math.min(200, Math.round(drag.value + (drag.y - event.clientY) / 2)));
      if (String(value) === tone.value) return;
      tone.value = String(value);
      toneChanged();
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture", "blur"])
      listen(tone, type, finish);
    listen(tone, "click", (event) => event.preventDefault());
  }

  function setButtonState(state) {
    const playBtn = $("playNow");
    const stopBtn = $("stop");
    const toneInput = $("tone");
    const durationInput = $("songDuration");
    const playing = (state === "playing");

    if (playBtn) {
      playBtn.classList.toggle("filled", playing);
      playBtn.setAttribute("aria-pressed", playing ? "true" : "false");
    }
    if (stopBtn) {
      stopBtn.classList.toggle("filled", !playing);
      stopBtn.setAttribute("aria-pressed", playing ? "false" : "true");
    }
    if (playing) cancelToneDrag();
    if (toneInput) toneInput.disabled = playing;
    if (durationInput) durationInput.disabled = playing;

    announce(playing ? "Playing" : "Stopped");
  }

  // =========================
  // AUDIO CORE
  // =========================
  let audioContext = null;
  let bus = null;
  let bridgeAudioEl = null;
  let teardownTimer = null;
  let cleanupInterval = null;
  let startRequest = 0;
  const activeVoices = new Set();
  const offlineVoices = new WeakMap();
  // Own allocations immediately, including voices whose construction throws
  // before registerVoice. Finished batches remove their nodes from this set.
  const offlineNodes = new WeakMap();
  // Allow the per-voice lowpass to settle before disconnecting its output.
  const VOICE_SETTLE_SECONDS = 0.1;

  function registerVoice(ctx, nodes, endTime, countsForEnd = true) {
    const voice = { nodes, releaseAt: endTime + (offlineVoices.has(ctx) ? 1 : VOICE_SETTLE_SECONDS) };
    if (offlineVoices.has(ctx)) {
      offlineVoices.get(ctx).push(voice);
      return voice;
    }
    if (ctx !== audioContext || !bus) return voice;
    activeVoices.add(voice);
    if (countsForEnd) bus.lastVoiceEnd = Math.max(bus.lastVoiceEnd, endTime + VOICE_SETTLE_SECONDS);
    return voice;
  }

  function cleanupFinishedVoices() {
    if (!audioContext || !bus) return;
    const now = audioContext.currentTime;
    for (const voice of activeVoices) {
      if (now < voice.releaseAt) continue;
      for (const node of voice.nodes) {
        try { node.disconnect(); } catch {}
        activeNodes.delete(node);
      }
      activeVoices.delete(voice);
    }
    // Use the audio clock: a suspended context must not lose its pending tail.
    if (isEndingNaturally && now >= bus.lastVoiceEnd + bus.tailSeconds) {
      stopAllManual(true);
    }
  }

  // Active node tracking
  const activeNodes = new Set();

  function trackNode(ctx, n) {
    if (n && ctx === audioContext) activeNodes.add(n);
    else if (n) offlineNodes.get(ctx)?.add(n);
    return n;
  }

  function killAllActiveNodes(now = 0) {
    for (const n of Array.from(activeNodes)) {
      try { n.stop?.(now); } catch {}
      try { n.disconnect?.(); } catch {}
      activeNodes.delete(n);
    }
    activeVoices.clear();
  }

  let cachedImpulseBuffer = null;
  let cachedImpulseProfile = null;

  function ensureAudioContext() {
    if (audioContext && audioContext.state !== "closed") return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audioContext = new Ctx();
  }

  function ensureBridge() {
    if (bridgeAudioEl) return;
    bridgeAudioEl = document.createElement("audio");
    bridgeAudioEl.id = "open-airplay-bridge";
    bridgeAudioEl.setAttribute("playsinline", "true");
    bridgeAudioEl.setAttribute("aria-hidden", "true");
    bridgeAudioEl.loop = true;
    bridgeAudioEl.muted = false; // Keep the audio bridge active.
    Object.assign(bridgeAudioEl.style, {
      position: "fixed", width: "1px", height: "1px", opacity: "0.01",
      left: "-9999px", zIndex: "-1", pointerEvents: "none"
    });
    document.body.appendChild(bridgeAudioEl);
  }

  function createImpulseResponse(ctx, seed = 0, cache = true, duration = 10, profile = "classic") {
    if (cache && cachedImpulseBuffer && cachedImpulseBuffer.sampleRate === ctx.sampleRate &&
        cachedImpulseBuffer.length === Math.floor(ctx.sampleRate * duration) && cachedImpulseProfile === profile) return cachedImpulseBuffer;

    const decay = 2.8, rate = ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = ctx.createBuffer(2, length, rate);
    const r = mulberry32((seed ^ 0xC0FFEE) >>> 0);
    const lowAlpha = 1 - Math.exp(-2 * Math.PI * 300 / rate);
    const bodyAlpha = 1 - Math.exp(-2 * Math.PI * 1800 / rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let low = 0, body = 0;
      for (let i = 0; i < length; i++) {
        const noise = r() * 2 - 1;
        if (profile === "spectral") {
          low += lowAlpha * (noise - low);
          body += bodyAlpha * (noise - body);
          // Deterministic complementary bands: long foundation, shorter body,
          // gently damped highs. No pitch shifting or extra convolution bus.
          data[i] = 0.75 * low * Math.pow(1 - i / length, decay) +
            0.55 * (body - low) * Math.pow(Math.max(0, 1 - i / (rate * 18)), decay) +
            0.10 * (noise - body) * Math.pow(Math.max(0, 1 - i / (rate * 8)), decay);
        } else data[i] = noise * Math.pow(1 - i / length, decay);
      }
    }
    if (cache) { cachedImpulseBuffer = impulse; cachedImpulseProfile = profile; }
    return impulse;
  }

  // Parallel coloration, upstream of the existing reverb.
  // Slow independent LFOs move the filter centers throughout each note.
  function createMovingResonators(ctx, input, output, endTime, directOutput, startTime = ctx.currentTime, profile = "classic") {
    const nodes = [], lfos = [];
    const own = node => { nodes.push(node); return node; };
    const dispose = () => {
      for (const lfo of lfos) { try { lfo.stop(ctx.currentTime); } catch {} }
      for (const node of nodes) { try { node.disconnect(); } catch {} }
    };
    try {
      const blend = own(ctx.createGain());
      blend.gain.value = profile === "spectral" ? 0.10 : 0.18;
      blend.connect(output);
      // Expose the same moving overtones directly, without adding a second bank
      // or changing the original pre-reverb route. Both follow the existing send.
      if (directOutput) blend.connect(directOutput);
      const start = startTime;
      for (const [frequency, speed, depth] of profile === "spectral" ? [
        [220, 0.017, 300], [640, 0.011, 240], [1500, 0.009, 180]
      ] : [
        [420, 0.037, 480], [1050, 0.023, 600], [2400, 0.017, 420]
      ]) {
        const filter = own(ctx.createBiquadFilter());
        filter.type = "bandpass";
        filter.frequency.value = frequency;
        filter.Q.value = profile === "spectral" ? 1.2 : 3;
        const lfo = own(ctx.createOscillator());
        lfos.push(lfo);
        lfo.type = "sine";
        lfo.frequency.value = speed;
        const modulation = own(ctx.createGain());
        modulation.gain.value = depth; // Cents, so movement is proportional to pitch.
        lfo.connect(modulation);
        modulation.connect(filter.detune);
        input.connect(filter);
        filter.connect(blend);
        lfo.start(start);
        if (Number.isFinite(endTime)) lfo.stop(endTime);
      }
      return {
        // At the lowest center (~318 Hz), Q=3 rings out well within this allowance.
        tailSeconds: 0.1,
        dispose
      };
    } catch (error) {
      dispose();
      throw error;
    }
  }

  const spatialStates = new WeakMap();
  const instrumentNames = ['bell', 'organ', 'bass', 'voice', 'drums'];
  const stemBuses = new WeakMap();

  function instrumentFor(kind) {
    if (kind === 'arpeggio' || kind === 'vowel') return 'voice';
    if (kind === 'bell' || kind === 'organ' || kind === 'bass') return kind;
    return 'drums';
  }

  // Render the full score, even for a single stem. In particular, the kick
  // still drives the bass sidechain and the room gets every original send.
  function exportBuses(ctx, part, master, send, own) {
    const silent = own(ctx.createGain());
    silent.gain.value = 0;
    silent.connect(master);
    const channels = new Map();
    for (const name of instrumentNames) channels.set(name, {
      dry: part === name ? master : silent,
      wet: part === 'room' ? send : silent
    });
    stemBuses.set(ctx, channels);
  }

  // Original level, interleaved stereo PCM. Encode in chunks so a Long
  // performance never needs a second contiguous full-length audio buffer.
  function stereo24(source) {
    const header = new ArrayBuffer(44), view = new DataView(header);
    const tag = (at, text) => {
      for (let i = 0; i < text.length; i++) view.setUint8(at + i, text.charCodeAt(i));
    };
    const bytes = source.length * 6;
    tag(0, 'RIFF');
    view.setUint32(4, 36 + bytes, true);
    tag(8, 'WAVE');
    tag(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 2, true);
    view.setUint32(24, source.sampleRate, true);
    view.setUint32(28, source.sampleRate * 6, true);
    view.setUint16(32, 6, true);
    view.setUint16(34, 24, true);
    tag(36, 'data');
    view.setUint32(40, bytes, true);
    const chunks = [header], channels = [source.getChannelData(0), source.getChannelData(1)];
    for (let i = 0; i < source.length; i += 65536) {
      const end = Math.min(i + 65536, source.length);
      const pcm = new Uint8Array((end - i) * 6);
      let pos = 0;
      for (let n = i; n < end; n++) {
        for (let ch = 0; ch < 2; ch++) {
          const sample = Math.min(8388607, Math.max(-8388608, Math.round(channels[ch][n] * 8388608)));
          pcm[pos++] = sample;
          pcm[pos++] = sample >> 8;
          pcm[pos++] = sample >> 16;
        }
      }
      chunks.push(new Blob([pcm]));
    }
    return new Blob(chunks, { type: 'audio/wav' });
  }
  function initializeNoteDrift(ctx, seed, drumMix) {
    const state = { random: mulberry32((seed ^ 0x57E2E0) >>> 0), nodes: [] };
    spatialStates.set(ctx, state);
    if (drumMix === 1 || drumMix === 2) {
      state.drums = createDrumMix(ctx, state);
      state.drums.snareRoom = drumMix === 2;
    }
  }

  // One trajectory per note, shared by its FM partials and both output paths.
  function createHighpass(ctx, frequency, own) {
    const filter = own(ctx.createBiquadFilter());
    filter.type = "highpass";
    filter.frequency.value = frequency;
    // Web Audio expresses low/high-pass Q in dB, not as a linear factor.
    filter.Q.value = 20 * Math.log10(Math.SQRT1_2); // Butterworth: no resonant boost.
    return filter;
  }

  function highpassOutput(ctx, source, frequency, own) {
    if (!frequency) return source;
    const filter = createHighpass(ctx, frequency, own);
    source.connect(filter);
    return filter;
  }

  function createNoteDrift(ctx, destination, wetSend, time, duration, plannedPan, initialPan = 0, highpassHz = 0, roomSend = 1) {
    const state = spatialStates.get(ctx);
    const random = state.random;
    const pan = trackNode(ctx, ctx.createStereoPanner());
    const level = trackNode(ctx, ctx.createGain());
    level.gain.value = Math.SQRT2; // Preserve the mono voice's centered level.
    pan.pan.setValueAtTime(initialPan, time);
    const target = plannedPan === undefined ? choosePan(random) : plannedPan;
    if (target !== null) pan.pan.linearRampToValueAtTime(target, time + duration);
    pan.connect(level);
    const nodes = [pan, level];
    const output = highpassOutput(ctx, level, highpassHz, node => { nodes.push(trackNode(ctx, node)); return node; });
    output.connect(destination);
    if (roomSend === 1) output.connect(wetSend);
    else {
      const send = trackNode(ctx, ctx.createGain()); nodes.push(send);
      send.gain.value = roomSend; output.connect(send); send.connect(wetSend);
    }
    registerVoice(ctx, nodes, time + duration);
    if (ctx !== audioContext) state.nodes.push(...nodes);
    return pan;
  }

  function disposeNoteDrift(ctx) {
    const state = spatialStates.get(ctx);
    if(state?.dubRoom){
      for(const mod of state.dubRoom.modulators){try{mod.osc.stop(ctx.currentTime);}catch{}mod.osc.disconnect();mod.gain.disconnect();}
      for(const bank of state.dubRoom.banks.values())for(const node of bank.nodes)node.disconnect();
    }
    if (state) for (const node of state.nodes) node.disconnect();
    spatialStates.delete(ctx);
  }

  function teardownBusHard() {
    clearTimeout(teardownTimer);
    teardownTimer = null;
    clearInterval(cleanupInterval);
    cleanupInterval = null;
    if (!audioContext || !bus) return;
    try { bus.masterGain.gain.cancelScheduledValues(audioContext.currentTime); } catch {}
    try { bus.masterGain.gain.setValueAtTime(0, audioContext.currentTime); } catch {}

    killAllActiveNodes(audioContext.currentTime);
    bus.resonators?.dispose();
    for (const node of bus.highpasses) node.disconnect();
    disposeNoteDrift(audioContext);

    try { bus.reverbReturn.disconnect(); } catch {}
    try { bus.reverbSend.disconnect(); } catch {}
    try { bus.reverbPreDelay.disconnect(); } catch {}
    try { bus.reverbNode.disconnect(); } catch {}
    try { bus.reverbLP.disconnect(); } catch {}
    try { bus.masterGain.disconnect(); } catch {}
    try { bus.streamDest.disconnect(); } catch {}
    bus.streamDest.stream.getTracks().forEach(track => track.stop());

    // Release the bridge stream to prevent lingering iOS audio hardware activity.
    if (bridgeAudioEl?.srcObject) {
      try { bridgeAudioEl.pause(); } catch {}
      try { bridgeAudioEl.srcObject.getTracks().forEach(t => t.stop()); } catch {}
      try { bridgeAudioEl.srcObject = null; } catch {}
    }

    bus = null;
  }

  function buildMixBus(seed = sessionSeed, roomSeconds = 10, roomProfile = "classic", highpass = false, mediaBridge = true, reverbHighpass = 40, version = 0, drumMix) {
    ensureAudioContext();
    teardownBusHard();

    // Own each allocation immediately: setup can fail before `bus` exists.
    const nodes = [];
    const own = node => { nodes.push(node); return node; };
    const highpasses = [], ownHighpass = node => { highpasses.push(node); return own(node); };
    let resonators;
    try {
      const masterGain = own(audioContext.createGain());
      masterGain.gain.value = MASTER_VOL;
      // Keep the final fade after all recursive filters, so Stop also fades
      // their residual signal before the graph is disconnected.
      const masterInput = highpass ? createHighpass(audioContext, 12, ownHighpass) : masterGain;
      if (highpass) masterInput.connect(masterGain);
      masterGain.connect(audioContext.destination);

      const streamDest = own(audioContext.createMediaStreamDestination());
      masterGain.connect(streamDest);

      const reverbPreDelay = own(audioContext.createDelay(0.1));
      reverbPreDelay.delayTime.value = 0.015;

      const reverbNode = own(audioContext.createConvolver());
      reverbNode.buffer = createImpulseResponse(audioContext, 0, true, roomSeconds, roomProfile);

      const reverbLP = own(audioContext.createBiquadFilter());
      reverbLP.type = "lowpass";
      reverbLP.frequency.value = 4200;
      reverbLP.Q.value = 0.7;

      const reverbSend = own(audioContext.createGain());
      reverbSend.gain.value = 0.0;

      const reverbReturn = own(audioContext.createGain());
      reverbReturn.gain.value = REVERB_RETURN_LEVEL;

      // Schedule the whole performance ahead of the current render quantum.
      const origin = audioContext.currentTime + 0.05;
      initializeNoteDrift(audioContext, seed, drumMix);
      if(version>=39&&version<=40)initializeDubRoom(audioContext,reverbNode.buffer,origin);
      if([41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58].includes(version))spatialStates.get(audioContext).referenceRoom={low:reverbLP,until:origin};
      const sendOutput = highpassOutput(audioContext, reverbSend, highpass ? 60 : 0, ownHighpass);
      sendOutput.connect(reverbPreDelay);
      resonators = createMovingResonators(audioContext, sendOutput, reverbPreDelay, undefined,
        roomProfile === "spectral" ? undefined : masterGain, origin, roomProfile);
      reverbPreDelay.connect(reverbNode);
      reverbNode.connect(reverbLP);
      highpassOutput(audioContext, reverbLP, highpass ? reverbHighpass : 0, ownHighpass).connect(reverbReturn);
      reverbReturn.connect(masterInput);

      bus = {
        origin, masterGain, masterInput, reverbSend, reverbReturn, streamDest,
        reverbPreDelay, reverbNode, reverbLP, resonators, highpasses,
        lastVoiceEnd: audioContext.currentTime,
        tailSeconds: reverbNode.buffer.duration + reverbPreDelay.delayTime.value + 0.25 + resonators.tailSeconds
      };
      cleanupInterval = setInterval(cleanupFinishedVoices, 250);

      // Desktop modular windows have one audible path. The stream still
      // receives the same mix for recording, without playing a second copy.
      if (mediaBridge) {
        ensureBridge();
        bridgeAudioEl.srcObject = streamDest.stream;
      }
    } catch (error) {
      clearInterval(cleanupInterval);
      cleanupInterval = null;
      resonators?.dispose();
      disposeNoteDrift(audioContext);
      for (const node of nodes) {
        try { node.disconnect(); } catch {}
        if (node.stream) for (const track of node.stream.getTracks()) track.stop();
      }
      bus = null;
      throw error;
    }
  }

  // =========================
  // LIVE RECORDING
  // =========================
  let mediaRecorder = null;
  let isRecording = false;

  function stopRecording() {
    const recorder = mediaRecorder;
    mediaRecorder = null;
    isRecording = false;
    if (recorder && recorder.state !== "inactive") {
      try { recorder.stop(); } catch {
        pendingRecordings.get(recorder)?.();
        announce("Recording could not be saved");
      }
    }
  }

  function setRecordUI(on) {
    // Recording is a keyboard-only feature (Shift+R), documented in README.md.
    // Feedback stays on the same invisible aria-live channel as everything else
    // rather than adding any visible UI.
    announce(on ? "Recording started" : "Recording saved");
  }

  function toggleRecording() {
    if (disposed || !bus?.streamDest?.stream) return;

    if (isRecording) {
      stopRecording();
      return;
    }

    // Each recording owns its asynchronous callbacks, chunks, and MIME type.
    const recordedChunks = [];
    let recorder;
    try {
      const types = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg"];
      const mimeType = types.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || "";
      recorder = new MediaRecorder(bus.streamDest.stream, mimeType ? { mimeType } : undefined);
    } catch (e) {
      announce("Recording unavailable in this browser");
      return;
    }

    let failed = false;
    const cleanup = () => {
      recordedChunks.length = 0;
      recorder.ondataavailable = recorder.onerror = recorder.onstop = null;
      pendingRecordings.delete(recorder);
    };
    pendingRecordings.set(recorder, cleanup);
    recorder.ondataavailable = e => { if (e.data.size > 0) recordedChunks.push(e.data); };
    recorder.onerror = () => {
      failed = true;
      if (mediaRecorder === recorder) {
        stopRecording();
        announce("Recording failed");
      }
    };
    recorder.onstop = () => {
      if (mediaRecorder === recorder) {
        mediaRecorder = null;
        isRecording = false;
      }
      if (disposed || !recordedChunks.length) {
        cleanup();
        if (!disposed && !isRecording) announce(failed ? "Recording failed" : "Recording contained no audio");
        return;
      }
      const blob = new Blob(recordedChunks, { type: recorder.mimeType || recordedChunks[0].type || "audio/webm" });
      cleanup();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const extension = blob.type.includes("ogg") ? "ogg" : blob.type.includes("mp4") ? "m4a" : "webm";
      a.download = `open-live-${Date.now()}.${extension}`;
      document.body.appendChild(a);
      a.click();
      if (!isRecording) {
        if (failed) announce("Recording failed; partial audio saved");
        else setRecordUI(false);
      }
      setTimeout(() => { try { document.body.removeChild(a); } catch {} URL.revokeObjectURL(url); }, 100);
    };

    try { recorder.start(250); } catch {
      cleanup();
      announce("Recording could not start");
      return;
    }
    mediaRecorder = recorder;
    isRecording = true;
    setRecordUI(true);
  }

  // =========================
  // RNG
  // =========================
  let sessionSeed = 0;
  let rng = Math.random;
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function() {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function setSeed(seed) { sessionSeed = (seed >>> 0); rng = mulberry32(sessionSeed); }
  function rand() { return rng(); }
  function chance(p) { return rand() < p; }

  // =========================
  // MUSICAL STRUCTURE
  // =========================
  function circDist(a, b) { const d = Math.abs(a - b); return Math.min(d, 7 - d); }

  let isPlaying = false;
  let isEndingNaturally = false;
  let timerInterval = null;

  let sessionStartTime = 0;
  let sessionSnapshot = null;
  let liveCursor = 0;
  let liveNextGroup = null;
  let liveTimeShift = 0;

  // Conservative compositional eligibility, evaluated on already planned notes.
  // This consumes no random numbers and does not alter the approach to an ending.
  function qualifiedEnding(history, degree, isMinor, atClimax, droneNotes, time) {
    if (history.length < 4 || atClimax || (degree !== 4 && degree !== 5)) return null;
    if (degree === 5 && isMinor) return null;
    const current = history.at(-1), previous = history.at(-2);
    const tensionLimit = degree === 5 ? 0.15 : 0.25;
    if (!history.slice(-4).every(n => n.key === current.key && n.tension <= tensionLimit)) return null;
    const interval = (a, b) => 12 * Math.log2(a / b);
    const step = Math.abs(interval(current.freq, previous.freq));
    if (step > 2.01) return null;
    const earlier = history.slice(0, -1);
    const returnAt = earlier.findIndex(n => n.key === current.key && Math.abs(interval(n.freq, current.freq)) < 0.01);
    if (returnAt < 0) return null;
    if (degree === 5) {
      // A sixth must complete a small excursion back to a known pitch, rather
      // than simply repeat or end a new upward run. No particular melody is prescribed.
      const gesture = history.slice(returnAt);
      if (gesture.length < 3 || step < 0.01 || !gesture.every((n, i) =>
        n.key === current.key && n.tension <= tensionLimit &&
        (i === 0 || Math.abs(interval(n.freq, gesture[i - 1].freq)) <= 2.01))) return null;
    }
    // Include drone release and room decay. Avoid a fresh drone attack and
    // semitone, major-seventh, or tritone clashes with its nominal pitches.
    // FM partials remain inharmonic; this is a harmonic safeguard, not an audition.
    for (const drone of droneNotes) {
      if (time < drone.time + 2) return null;
      const pitchClass = ((Math.round(interval(current.freq, drone.freq)) % 12) + 12) % 12;
      if ([1, 6, 11].includes(pitchClass)) return null;
    }
    return degree === 5 ? "sixth" : "fifth";
  }

  // The live musical rules have one owner. Planning draws all musical and
  // spatial choices before rendering; neither renderer consumes these streams.
  function createPerformanceGenerator(seed, baseFreq, duration, engine = ENGINE_VERSION) {
    const rand = mulberry32(seed);
    const chance = p => rand() < p;
    const spatialRandom = mulberry32((seed ^ 0x57E2E0) >>> 0);
    let nextTimeA = 0.05, patternIdxA = 0, notesSinceModulation = 0;
    let circlePosition = 0, isMinor = false;
    const runDensity = 0.05 + rand() * 0.20;
    const noteDur = (1 / runDensity) * 2.5;
    let phraseStep = 0, phraseCount = 0, arcLen = 6, arcPos = -1, arcClimaxAt = 4;
    let tension = 0, lastCadenceType = "none", currentCadenceType = "none";
    let lastDroneStart = -9999, lastDroneDur = 0, finished = false;
    const allowOpenEnding = engine === ENGINE_VERSION && duration !== Infinity;
    const endingHistory = [];
    let endingDrones = [];
    function startNewArc() {
      arcLen = 4 + Math.floor(rand() * 5);
      arcClimaxAt = Math.max(2, arcLen - 2 - Math.floor(rand() * 2));
      arcPos = -1;
      tension = clamp01(tension * 0.4 + 0.05);
    }

    function cadenceRepeatPenalty(type) {
      if (type !== lastCadenceType) return 0.0;
      if (type === "authentic") return 0.30;
      return 0.18;
    }

    function pickCadenceTypeForPhrase() {
      const nearClimax = (arcPos === arcClimaxAt);
      const lateArc = (arcPos >= arcLen - 2);
      let w = { evaded: 0.20, half: 0.28, plagal: 0.12, deceptive: 0.18, authentic: 0.22 };

      if (arcPos < arcClimaxAt) { w.authentic = 0.05; w.evaded += 0.2; w.half += 0.1; }
      w.authentic += tension * 0.25; w.deceptive += tension * 0.10; w.evaded -= tension * 0.18;

      if (nearClimax) { w.authentic += 0.25; w.deceptive += 0.10; w.evaded -= 0.20; }
      if (lateArc && tension > 0.45) { w.authentic += 0.22; w.evaded -= 0.15; }
      if (isMinor) { w.deceptive += 0.05; w.plagal -= 0.02; }

      for (const k of Object.keys(w)) w[k] = Math.max(0.001, w[k] - cadenceRepeatPenalty(k));

      const keys = Object.keys(w);
      const sum = keys.reduce((a, k) => a + w[k], 0);
      let r = rand() * sum;
      for (const k of keys) { r -= w[k]; if (r <= 0) return k; }
      return "authentic";
    }

    function cadenceTargets(type) {
      switch (type) {
        case "authentic": return { pre: 6, end: 0, wantLT: true };
        case "half":      return { pre: 1, end: 4, wantLT: false };
        case "plagal":    return { pre: 3, end: 0, wantLT: false };
        case "deceptive": return { pre: 6, end: 5, wantLT: true };
        case "evaded":    return { pre: 6, end: 2, wantLT: true };
        default:          return { pre: 2, end: 0, wantLT: false };
      }
    }

    function getScaleNote(baseFreq, scaleIndex, circlePos, minorMode, opts = {}) {
      let pos = circlePos % 12; if (pos < 0) pos += 12;
      let semitones = (pos * 7) % 12;
      let rootOffset = semitones; if (minorMode) rootOffset = (semitones + 9) % 12;
      const majorIntervals = [0, 2, 4, 5, 7, 9, 11];
      const minorIntervals = [0, 2, 3, 5, 7, 8, 10];
      const len = 7;
      const octave = Math.floor(scaleIndex / len);
      const degree = ((scaleIndex % len) + len) % len;
      let intervals = minorMode ? minorIntervals : majorIntervals;
      if (minorMode && opts.raiseLeadingTone && degree === 6) { intervals = minorIntervals.slice(); intervals[6] = 11; }
      const noteValue = rootOffset + intervals[degree] + (octave * 12);
      return baseFreq * Math.pow(2, noteValue / 12);
    }

    function updateHarmonyState() {
      const r = rand();
      let pressure = Math.min(1.0, notesSinceModulation / 48.0);
      if (arcPos === arcClimaxAt) pressure *= 2.5;
      pressure = Math.min(1.0, pressure);
      if (r < pressure * 0.35) {
         if (chance(0.2)) isMinor = !isMinor;
         else circlePosition += (chance(0.5) ? 1 : -1);
         notesSinceModulation = 0;
      }
    }

    function degreeFromIdx(idx) {
      const base = Math.floor(idx / 7) * 7;
      return ((idx - base) % 7 + 7) % 7;
    }

    function shouldUseThirdDrone({ atCadenceZone, tensionVal, cadenceType, melodyDeg }) {
      if (atCadenceZone) return false;
      if (tensionVal >= 0.55) return false;
      if (cadenceType === "half" || cadenceType === "deceptive" || cadenceType === "evaded") return false;
      return (melodyDeg === 0 || melodyDeg === 2 || melodyDeg === 4);
    }


    startNewArc();
    const initialArcLen = arcLen, initialClimax = arcClimaxAt;
    arcPos++;
    currentCadenceType = pickCadenceTypeForPhrase();

    return {
      density: runDensity, arcLen: initialArcLen, arcClimaxAt: initialClimax,
      get nextTime() { return nextTimeA; },
      next() {
        if (finished) return null;
        const group = { time: nextTimeA, notes: [], ending: false };
        let appliedDur = noteDur;
        let pressure = Math.min(1.0, notesSinceModulation / 48.0);
        updateHarmonyState();

        if (duration !== Infinity && nextTimeA >= duration + LOOKAHEAD) {
          if (patternIdxA % 7 === 0) {
            let fEnd = getScaleNote(baseFreq, patternIdxA, circlePosition, isMinor);
            while (fEnd > MELODY_CEILING_HZ && patternIdxA > -14) {
                patternIdxA -= 7;
                fEnd = getScaleNote(baseFreq, patternIdxA, circlePosition, isMinor);
            }
            fEnd = clampFreqMin(fEnd, MELODY_FLOOR_HZ);
            group.notes.push(planBell(fEnd, nextTimeA, 25.0, 0.5, 0, 0, rand, spatialRandom));
            finished = true;
            group.ending = true;
            if (allowOpenEnding) group.endingKind = "tonic";
            return group;
          }
        }

        phraseStep = (phraseStep + 1) % 16;
        if (phraseStep === 0) {
          phraseCount++;
          arcPos = (arcPos + 1);
          if (arcPos >= arcLen) startNewArc();
          currentCadenceType = pickCadenceTypeForPhrase();
        }

        const isCadence = (phraseStep >= 13);
        if (chance(phraseStep === 15 ? 0.85 : 0.2)) appliedDur *= 1.2;

        if (isCadence) {
            const cadenceDegrees = [0, 1, 3, 4, 5];
            const currentOctave = Math.floor(patternIdxA / 7) * 7;
            let deg = patternIdxA - currentOctave;
            deg = ((deg % 7) + 7) % 7;
            let best = cadenceDegrees[0];
            let bestD = circDist(deg, best);
            for (let i = 1; i < cadenceDegrees.length; i++) {
              const t = cadenceDegrees[i]; const d = circDist(deg, t);
              if (d < bestD || (d === bestD && chance(0.5))) { best = t; bestD = d; }
            }
            let targetDeg = best;
            if (!chance(0.6)) {
              const dir = chance(0.65) ? -1 : 1;
              targetDeg = (targetDeg + dir + 7) % 7;
            }
            let delta = targetDeg - deg;
            if (delta > 3) delta -= 7; if (delta < -3) delta += 7;
            patternIdxA = currentOctave + deg + delta;

            const ct = currentCadenceType;
            const cadencePlan = cadenceTargets(ct);

            if (phraseStep === 14 && chance(0.70)) {
               const curOct = Math.floor(patternIdxA / 7) * 7;
               const curDeg = ((patternIdxA - curOct) % 7 + 7) % 7;
               let deltaPre = cadencePlan.pre - curDeg;
               if (deltaPre > 3) deltaPre -= 7; if (deltaPre < -3) deltaPre += 7;
               patternIdxA += deltaPre;
            }

            if (phraseStep === 15) {
               const curOct = Math.floor(patternIdxA / 7) * 7;
               const curDeg = ((patternIdxA - curOct) % 7 + 7) % 7;
               let deltaEnd = cadencePlan.end - curDeg;
               if (deltaEnd > 3) deltaEnd -= 7; if (deltaEnd < -3) deltaEnd += 7;

               if (chance(0.35)) {
                  patternIdxA += deltaEnd;
               } else if (chance(0.25)) {
                  patternIdxA += (deltaEnd > 0 ? deltaEnd - 1 : deltaEnd + 1);
               }

               if(ct === "authentic") tension = clamp01(tension - 0.22);
               else tension = clamp01(tension + 0.10);
               lastCadenceType = ct;
            }
        } else {
            let currentEvalFreq = getScaleNote(baseFreq, patternIdxA, circlePosition, isMinor);
            let upChance = 0.5;
            if (currentEvalFreq >= MELODY_CEILING_HZ * 0.8) {
                upChance = 0.15;
            } else if (currentEvalFreq <= MELODY_FLOOR_HZ * 1.2) {
                upChance = 0.85;
            }
            patternIdxA += (rand() < upChance ? 1 : -1);
        }

        const cadencePlan = currentCadenceType ? cadenceTargets(currentCadenceType) : null;
        const wantLT = cadencePlan ? cadencePlan.wantLT : false;
        const degNow = degreeFromIdx(patternIdxA);
        const raiseLT = isMinor && isCadence && wantLT && (degNow === 6);

        let freq = getScaleNote(baseFreq, patternIdxA, circlePosition, isMinor, { raiseLeadingTone: raiseLT });

        while (freq > MELODY_CEILING_HZ && patternIdxA > -14) {
            patternIdxA -= 7;
            freq = getScaleNote(baseFreq, patternIdxA, circlePosition, isMinor, { raiseLeadingTone: raiseLT });
        }
        freq = clampFreqMin(freq, MELODY_FLOOR_HZ);

        const isArcStart = (arcPos === 0 && phraseStep === 0);
        const isClimax = (arcPos === arcClimaxAt && phraseStep === 0);
        const atPhraseStart = (phraseStep === 0);

        let droneProb = 0.04;
        if (atPhraseStart) droneProb = 0.18;

        const canStartDrone = (nextTimeA >= lastDroneStart + lastDroneDur * 0.65);

        if (canStartDrone && (isArcStart || isClimax || chance(droneProb))) {
           const ct = currentCadenceType || "authentic";
           let droneRootDegree = 0;
           if (!isArcStart && !isClimax) {
             if (ct === "half") droneRootDegree = 4;
             else if (ct === "deceptive") droneRootDegree = chance(0.6) ? 0 : 5;
             else if (ct === "plagal") droneRootDegree = chance(0.6) ? 3 : 0;
             else droneRootDegree = 0;
           }

           const melodyDegNow = degreeFromIdx(patternIdxA);
           const useThirdColor = shouldUseThirdDrone({
             atCadenceZone: (phraseStep >= 13),
             tensionVal: tension,
             cadenceType: ct,
             melodyDeg: melodyDegNow
           });

           const curRegister = Math.floor(patternIdxA / 7);
           const droneOct = Math.min(curRegister - 1, 0);
           const droneIdx = droneOct * 7 + droneRootDegree;

           let droneRootFreq = getScaleNote(baseFreq, droneIdx, circlePosition, isMinor);
           droneRootFreq = clampFreqMin(droneRootFreq, DRONE_FLOOR_HZ);

           const t0 = Math.max(nextTimeA - 0.05, 0);
           let droneDur = isArcStart ? 32.0 : 22.0;

           lastDroneStart = t0;
           lastDroneDur = droneDur;

           const baseVol = (isArcStart || isClimax) ? 0.40 : 0.28;
           const quality = isMinor ? "min" : "maj";

           group.notes.push(...planDrone(droneRootFreq, t0, droneDur, baseVol, quality, useThirdColor, rand, spatialRandom));
        }

        const isDroneSolo = (arcPos === 0 && phraseStep < 12 && phraseCount > 0);
        if (!isDroneSolo) {
          group.notes.push(planBell(freq, nextTimeA, appliedDur, 0.4, pressure, tension, rand, spatialRandom));
        }

        notesSinceModulation++;
        nextTimeA += (1 / runDensity) * (0.95 + rand() * 0.1);
        if (allowOpenEnding) {
          endingDrones = endingDrones.filter(n => group.time < n.time + n.duration + 10.465);
          endingDrones.push(...group.notes.filter(n => n.kind === "bass"));
          if (!isDroneSolo) {
            endingHistory.push({ freq, key: `${((circlePosition % 12) + 12) % 12}:${isMinor}`,
              tension });
            if (endingHistory.length > 5) endingHistory.shift();
            // Consider the strike straddling the target, at most six seconds
            // early, and later strikes until the existing tonic fallback wins.
            const earliest = duration - Math.min(6, 1 / runDensity);
            if (group.time >= earliest && nextTimeA >= duration) {
              const kind = qualifiedEnding(endingHistory, degNow, isMinor,
                arcPos === arcClimaxAt, endingDrones, group.time);
              if (kind) {
                finished = true;
                group.ending = true;
                group.endingKind = kind;
              }
            }
          } else {
            // Do not join a remembered contour across a drone-only passage.
            endingHistory.length = 0;
          }
        }
        return group;
      }
    };
  }

  function resolveDuration(seed, durationInput) {
    if (durationInput === "short") return 60;
    if (durationInput === "long") {
      // Keep duration selection independent of the musical and spatial streams.
      const durationRandom = mulberry32((seed ^ 0x4C454E47) >>> 0);
      return 600 + Math.floor(durationRandom() * 1201);
    }
    if (durationInput === "infinite") return Infinity;
    throw new Error("Invalid duration");
  }

  function createPerformance(seed, tone, durationInput, engine = ENGINE_VERSION) {
    if (!SUPPORTED_ENGINES.has(engine)) throw new Error("Unsupported musical engine");
    const duration = resolveDuration(seed, durationInput);
    const generator = createPerformanceGenerator(seed, tone, duration, engine);
    const groups = [];
    let lastVoiceEnd = 0;
    while (duration !== Infinity || generator.nextTime < 1800) {
      const group = generator.next();
      if (!group) break;
      for (const note of group.notes) {
        lastVoiceEnd = Math.max(lastVoiceEnd, note.time + note.duration);
        if (note.voices) {
          note.voices.forEach(Object.freeze);
          Object.freeze(note.voices);
        }
        Object.freeze(note);
      }
      Object.freeze(group.notes);
      groups.push(Object.freeze(group));
      if (groups.length > 10000) throw new Error("Performance exceeded planning limit");
    }
    return Object.freeze({
      seed, tone, duration: durationInput, targetDuration: duration, density: generator.density,
      arcLen: generator.arcLen, arcClimaxAt: generator.arcClimaxAt,
      groups: Object.freeze(groups),
      // Include per-voice settling, resonator settling, the full IR and pre-delay.
      exportDuration: Math.max(duration === Infinity ? 1800 : duration, lastVoiceEnd)
        + VOICE_SETTLE_SECONDS + 0.1 + 10 + 0.015 + 0.25,
      continuation: duration === Infinity ? generator : null
    });
  }

  // Only plain note data is retained. Audio nodes are created near playback time.
  function choosePan(random) { return random() < 0.65 ? (random() * 2 - 1) * 0.22 : null; }

  function planBell(freq, time, duration, volume, instability, tensionAmt, rand, spatialRandom, floor = MELODY_FLOOR_HZ) {
    freq = clampFreqMin(freq, floor);

    const numVoices = 2 + Math.floor(rand() * 2);
    let totalAmp = 0;
    const isFractured = (tensionAmt > 0.75);
    const FRACTURE_RATIOS = [Math.SQRT2, 1.618, 2.414, 2.718, 3.1415];
    const ratioFuzz = isFractured ? 0.08 : 0.0;

    const baseRatio = isFractured
      ? FRACTURE_RATIOS[Math.floor(rand() * FRACTURE_RATIOS.length)]
      : (1.5 + rand() * 2.5);

    const voices = Array.from({ length: numVoices }, () => {
      let mRatio = baseRatio;
      if (isFractured) mRatio += (rand() - 0.5) * ratioFuzz;
      const mIndex = 1.0 + (tensionAmt * 2.0) + (rand() * 3.0);
      const v = { modRatio: mRatio, modIndex: mIndex, amp: rand() };
      totalAmp += v.amp;
      return v;
    });


    for (const voice of voices) {
      voice.frequency = freq + (rand() - 0.5) * (2 + instability * (isFractured ? 15 : 10)) * (floor / MELODY_FLOOR_HZ);
    }
    return { kind: "bell", freq, time, duration, volume, voices, totalAmp, pan: choosePan(spatialRandom) };
  }

  function planDrone(rootFreq, time, duration, baseVolume, quality, includeThird, random, spatialRandom) {
    const f0 = clampFreqMin(rootFreq, DRONE_FLOOR_HZ);
    const pitches = [[f0, 0.50], [f0 * Math.pow(2, 7 / 12), 0.30]];
    if (includeThird) pitches.push([f0 * Math.pow(2, (quality === "min" ? 3 : 4) / 12), 0.20]);
    return pitches.map(([freq, level]) => ({
      kind: "bass", freq, time, duration, volume: baseVolume * DRONE_GAIN_MULT * level,
      detune: (random() - 0.5) * 8, pan: choosePan(spatialRandom)
    }));
  }

  // =========================
  // SYNTH
  // =========================
  function scheduleNote(ctx, destination, wetSend, freq, time, duration, volume, instability = 0, tensionAmt = 0, planned = null) {
    const note = planned || planBell(freq, time, duration, volume, instability, tensionAmt, rand, spatialStates.get(ctx).random);
    freq = note.freq;
    const { voices, totalAmp } = note;
    const envelope = note.envelope;
    const varied = envelope && envelope.shape !== "original";
    const soundDuration = varied && envelope.shape === "swell-short" ? envelope.attack + envelope.decay : duration;

    const spatialInput = createNoteDrift(ctx, destination, wetSend, time, duration, note.pan, note.panStart, note.highpassHz, note.roomSend);
    voices.forEach(voice => {
      const carrier = trackNode(ctx, ctx.createOscillator());
      const modulator = trackNode(ctx, ctx.createOscillator());
      const modGain = trackNode(ctx, ctx.createGain());
      const ampGain = trackNode(ctx, ctx.createGain());
      const filter = trackNode(ctx, ctx.createBiquadFilter());

      filter.type = "lowpass";
      filter.frequency.value = note.filterCutoff ?? Math.min(freq * 3.5, 6000);
      filter.Q.value = note.filterQ ?? 0.6;
      if (note.bellSwell) {
        for (const [i, point] of note.bellSwell.entries())
          filter.frequency[i ? 'linearRampToValueAtTime' : 'setValueAtTime'](
            note.filterCutoff * point.level, time + point.time);
      }

      carrier.frequency.value = voice.frequency;
      modulator.frequency.value = freq * voice.modRatio;

      if (note.fmEnvelope) {
        for (let i = 0; i < note.fmEnvelope.length; i++) {
          const point = note.fmEnvelope[i];
          modGain.gain[i ? "exponentialRampToValueAtTime" : "setValueAtTime"](freq * voice.modIndex * point.level, time + point.time);
        }
      } else {
        modGain.gain.setValueAtTime(freq * voice.modIndex, time);
        modGain.gain.exponentialRampToValueAtTime(freq * 0.01, time + (duration * 0.3));
      }

      ampGain.gain.setValueAtTime(note.fmEnvelope ? 0 : 0.0001, time);
      const peak = (voice.amp / totalAmp) * volume;
      if (note.conductorEnvelope) {
        for (const point of window.OpenModular.bellGainPoints(note, peak).slice(1)) {
          const method = point.curve === "exponential" ? "exponentialRampToValueAtTime" : "linearRampToValueAtTime";
          ampGain.gain[method](point.value, time + point.time);
        }
      } else if (varied) {
        // Never schedule an exponential ramp to zero. Even a silent imported
        // note or negligible FM partial has a finite, click-free envelope.
        const safePeak = Math.max(0.0001, peak);
        if (envelope.curve === "continuous") ampGain.gain.linearRampToValueAtTime(safePeak, time + envelope.attack);
        else ampGain.gain.exponentialRampToValueAtTime(safePeak, time + envelope.attack);
        if (envelope.shape === "swell-long" && envelope.curve !== "continuous") {
          // Rejoin the original decay at its prominence boundary. Delaying
          // the peak must not leave a louder tail after the harmonic planner
          // treats this note as quiet. Pitches and pulse times stay unchanged.
          const midpoint = duration * 0.5;
          const originalLevel = safePeak * Math.pow(0.0001 / safePeak, (midpoint - 0.01) / (duration - 0.01));
          ampGain.gain.exponentialRampToValueAtTime(originalLevel, time + midpoint);
        }
        ampGain.gain.exponentialRampToValueAtTime(0.0001, time + soundDuration - 0.005);
        ampGain.gain.linearRampToValueAtTime(0, time + soundDuration);
      } else {
        // Original strikes, old scores, and Solo Open retain their exact DSP.
        ampGain.gain.exponentialRampToValueAtTime(peak, time + 0.01);
        ampGain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
      }

      modulator.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(ampGain);
      ampGain.connect(filter);
      filter.connect(spatialInput);

      modulator.start(time); carrier.start(time);
      modulator.stop(time + soundDuration); carrier.stop(time + soundDuration);
      registerVoice(ctx, [carrier, modulator, modGain, ampGain, filter], time + soundDuration);
    });
  }

  function scheduleBassVoice(ctx, destination, wetSend, freq, time, duration, volume, random = rand, planned = null) {
    const carrier = trackNode(ctx, ctx.createOscillator());
    const modulator = trackNode(ctx, ctx.createOscillator());
    const modGain = trackNode(ctx, ctx.createGain());
    const ampGain = trackNode(ctx, ctx.createGain());
    const lp = trackNode(ctx, ctx.createBiquadFilter());

    carrier.type = "sine";
    modulator.type = "sine";
    carrier.frequency.value = freq;
    modulator.frequency.value = freq * 2.0; 
    modulator.detune.value = planned ? planned.detune : (random() - 0.5) * 8;

    modGain.gain.setValueAtTime(0, time);
    modGain.gain.linearRampToValueAtTime(freq * 1.8, time + (duration * 0.5)); 
    modGain.gain.linearRampToValueAtTime(0, time + duration);

    const envelope = planned?.envelope;
    if (envelope?.shape === "bass-block") {
      for (const point of window.OpenModular.bellGainPoints(planned, volume)) {
        const method = point.curve === "set" ? "setValueAtTime" : point.curve === "linear" ? "linearRampToValueAtTime" : "exponentialRampToValueAtTime";
        ampGain.gain[method](point.value, time + point.time);
      }
    } else if (envelope?.shape === "bass-swell") {
      ampGain.gain.setValueAtTime(0.0001, time);
      ampGain.gain.linearRampToValueAtTime(Math.max(0.0001, volume), time + envelope.attack);
      ampGain.gain.exponentialRampToValueAtTime(0.0001, time + duration - 0.005);
      ampGain.gain.linearRampToValueAtTime(0, time + duration);
    } else {
      ampGain.gain.setValueAtTime(0.0001, time);
      ampGain.gain.exponentialRampToValueAtTime(volume, time + 2.0);
      ampGain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    }

    lp.type = "lowpass";
    lp.frequency.setValueAtTime(600, time);
    lp.Q.value = 0.6;

    modulator.connect(modGain); modGain.connect(carrier.frequency);
    carrier.connect(ampGain); ampGain.connect(lp);
    // Duck both the bass and its room feed. Leave existing reverb tails alone.
    const drums = spatialStates.get(ctx).drums;
    if (drums) {
      destination = drums.dryBassInput(destination);
      wetSend = drums.bassInput(wetSend);
    }
    lp.connect(createNoteDrift(ctx, destination, wetSend, time, duration, planned?.pan, planned?.panStart, planned?.highpassHz, planned?.roomSend));

    modulator.start(time); carrier.start(time);
    modulator.stop(time + duration); carrier.stop(time + duration);
    registerVoice(ctx, [carrier, modulator, modGain, ampGain, lp], time + duration);
  }

  // =========================
  // SCHEDULER
  function organEnvelope(gain, peak, time, duration, envelope) {
    const end = time + duration;
    gain.setValueAtTime(0, time);
    gain.linearRampToValueAtTime(peak, time + envelope.attack);
    if (envelope.swell !== undefined) {
      gain.linearRampToValueAtTime(peak * envelope.swell, time + envelope.attack + envelope.hold * 0.6);
      gain.linearRampToValueAtTime(peak, time + envelope.attack + envelope.hold);
    }
    gain.setValueAtTime(peak, time + envelope.attack + envelope.hold);
    gain.exponentialRampToValueAtTime(Math.min(0.00001, peak), end - 0.01);
    gain.linearRampToValueAtTime(0, end);
  }

  // Organ-only motion and air. A positive, feed-forward delay gives a real
  // flange without a feedback loop; the existing 100 ms settling allowance
  // covers its maximum 8 ms delay and the low-Q filters.
  function connectOrganAir(ctx, input, destination, wetSend, note, time, own) {
    const end = time + note.duration, fx = note.organFX;
    const shelf = own(ctx.createBiquadFilter());
    shelf.type = "highshelf"; shelf.frequency.value = 1800; shelf.gain.value = fx.restrained ? 3 : 6;
    shelf.connect(wetSend);
    const output = own(ctx.createStereoPanner()), level = own(ctx.createGain());
    output.pan.setValueAtTime(note.panStart ?? 0, time);
    output.pan.linearRampToValueAtTime(note.pan ?? 0, end);
    level.gain.value = Math.SQRT2;
    output.connect(level); level.connect(destination); level.connect(shelf);

    const sweepLfo = own(ctx.createOscillator()), sweepDepth = own(ctx.createGain());
    sweepLfo.type = "sine"; sweepLfo.frequency.value = fx.filterRate;
    sweepDepth.gain.value = fx.filterDirection * (fx.restrained ? 750 : 1500);
    sweepLfo.connect(sweepDepth);
    const flangeLfo = own(ctx.createOscillator()), delayDepth = own(ctx.createGain());
    flangeLfo.type = "sine"; flangeLfo.frequency.value = fx.flangeRate;
    delayDepth.gain.value = fx.flangeDirection * (fx.restrained ? 0.0015 : 0.003);
    flangeLfo.connect(delayDepth);
    const motion = (source, target) => {
      const sweep = own(ctx.createBiquadFilter()), clean = own(ctx.createGain()), filtered = own(ctx.createGain());
      const blend = own(ctx.createGain());
      sweep.type = "lowpass"; sweep.frequency.value = 900; sweep.Q.value = 0.55;
      sweepDepth.connect(sweep.detune);
      clean.gain.value = 0.6; filtered.gain.value = 0.4; blend.gain.value = 1;
      source.connect(clean); clean.connect(blend);
      source.connect(sweep); sweep.connect(filtered); filtered.connect(blend);
      const delay = own(ctx.createDelay(0.02)), dry = own(ctx.createGain()), flanged = own(ctx.createGain());
      delay.delayTime.value = 0.005; delayDepth.connect(delay.delayTime);
      dry.gain.value = 0.75; flanged.gain.value = 0.25;
      blend.connect(dry); dry.connect(target);
      blend.connect(delay); delay.connect(flanged); flanged.connect(target);
    };
    motion(input, output);

    // EQ cannot turn six low harmonics into hiss. This quiet, independent
    // seeded breath layer follows the chord envelope and has no dry route.
    // A fixed buffer rate also keeps the source identical across device rates.
    const noise = own(ctx.createBufferSource()), airAmp = own(ctx.createGain());
    const highpass = own(ctx.createBiquadFilter()), lowpass = own(ctx.createBiquadFilter());
    const airPan = own(ctx.createStereoPanner());
    const buffer = ctx.createBuffer(1, 44100 * (fx.restrained ? 0.5 : 4), 44100), data = buffer.getChannelData(0);
    const airRandom = mulberry32(fx.noiseSeed);
    for (let i = 0; i < data.length; i++) data[i] = airRandom() * 2 - 1;
    noise.buffer = buffer; noise.loop = true;
    highpass.type = "highpass"; highpass.frequency.value = 1800; highpass.Q.value = Math.SQRT1_2;
    lowpass.type = "lowpass"; lowpass.frequency.value = 6500; lowpass.Q.value = Math.SQRT1_2;
    organEnvelope(airAmp.gain, Math.max(1e-8, note.volume * (fx.restrained ? 0.15 : 0.35)), time, note.duration, note.envelope);
    airPan.pan.setValueAtTime(note.panStart ?? 0, time);
    airPan.pan.linearRampToValueAtTime(note.pan ?? 0, end);
    noise.connect(highpass); highpass.connect(lowpass); lowpass.connect(airAmp);
    motion(airAmp, airPan); airPan.connect(shelf);
    noise.start(time); noise.stop(end);
    sweepLfo.start(time); sweepLfo.stop(end + 0.01);
    flangeLfo.start(time); flangeLfo.stop(end + 0.01);
  }

  // A quiet harmonic organ registration. Every stop shares one smooth
  // attack/hold/fade, with a subtle seeded detune movement and the shared room.
  // A brief, original sung vowel. Synthesize the moving formants once, then
  // read grains slowly through that recording. Align offsets to whole periods
  // so the overlap preserves the written pitch. No microphone or sample files.
  function vowelBuffer(ctx, note) {
    const rate = Math.min(ctx.sampleRate, 48000);
    const random = mulberry32(note.noiseSeed ^ 0x564F574C);
    const frames = Math.ceil(rate * note.duration);
    const buffer = ctx.createBuffer(2, frames, rate);
    const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
    const weight = new Float32Array(frames);
    const period = rate / note.freq;
    const source = new Float32Array(Math.ceil(1.8 * rate));
    const smooth = x => { x=clamp01(x); return x*x*(3-2*x); };
    const resonance = (hz,center,width) => 1/(1+((hz-center)/width)**2);
    // Harmonic source with breath, an open glottal pulse and two moving
    // resonances. Keep the high formants soft relative to the first two.
    const partials = Math.min(40,Math.floor(4400/note.freq));
    const amplitudes = new Float32Array(partials);
    const phases = Array.from(amplitudes,()=>.22*(random()-.5));
    const table = new Float32Array(2048);
    for (let i=0;i<table.length;i++) table[i]=Math.sin(2*Math.PI*i/table.length);
    let breath = 0;
    for (let k=0;k<source.length;k++) {
      if (k%64===0) {
        const t=k/source.length;
        const open=smooth((t-.21)/.57);
        const f1=420 + open*355 + 16*Math.sin(13*t);
        const f2=810 + open*420 + 28*Math.sin(10*t+.35);
        let energy=0;
        for (let j=0;j<partials;j++) {
          const hz=(j+1)*note.freq;
          const level=(.22 + 2.7*resonance(hz,f1,102) + 1.85*resonance(hz,f2,135)
            + .74*resonance(hz,2520+125*open,200) + .27*resonance(hz,3330,190)) /
            Math.pow(j+1,.88);
          amplitudes[j]=level;
          energy+=level*level;
        }
        for (let j=0;j<partials;j++) amplitudes[j]*=.57/Math.sqrt(energy);
      }
      const phase = k/period;
      let value=0;
      for (let j=0;j<partials;j++)
        value+=amplitudes[j]*table[Math.floor(2048*((j+1)*phase+phases[j])) & 2047];
      breath=.81*breath+.19*(2*random()-1);
      source[k]=value+.038*breath;
    }

    // Hann windows, 120–250 ms. A little asymmetry in the two channels
    // comes from grain placement, never a detuned copy of the pitch.
    const pan = note.pan || 0;
    for (let at=-.22;at<note.duration;at+=.036+random()*.026) {
      const first=Math.round(at*rate), size=Math.round((.12+.13*random())*rate);
      const t=at+size/(2*rate);
      const width=Math.min(4.5,note.duration*.42);
      const mouth=smooth((t-note.change+width)/(width*1.45));
      const read=rate*(.14 + .28*clamp01(t/note.duration) + .97*mouth + (random()-.5)*.08);
      const offset=Math.round(Math.round((read-first)/period)*period + first);
      const place=pan + .16*Math.sin(1.6*t) + .34*(random()-.5);
      const l=Math.sqrt(1-place), r=Math.sqrt(1+place);
      const level=.93+.12*random();
      for (let j=Math.max(0,-first);j<size && first+j<frames;j++) {
        const k=first+j;
        const window=.5-.5*table[(Math.floor(j*2048/size)+512)&2047];
        const v=source[offset+j]*window*level;
        left[k]+=v*l; right[k]+=v*r; weight[k]+=window;
      }
    }
    const attack=Math.min(1.65,note.duration*.26), release=Math.min(3.3,note.duration*.34);
    for (let k=0;k<frames;k++) {
      const t=k/rate;
      const envelope=smooth(t/attack)*smooth((note.duration-t)/release);
      const swell=.79+.17*Math.sin(Math.PI*t/note.duration)+.04*Math.sin(t*2.2);
      const gain=envelope*swell*note.volume/Math.max(.01,weight[k]);
      left[k]*=gain; right[k]*=gain;
    }
    return buffer;
  }

  // The dry attack stays close. Two quiet reflections reach opposite
  // sides before the long shared room takes over. Filter the send only
  // so that low notes do not continually excite the bottom of the room.
  function cathedralSend(own, ctx, input, destination, wetSend, note, time = 0) {
    const high=own(ctx.createBiquadFilter());
    high.type='highpass';high.frequency.value=215;high.Q.value=-3;
    input.connect(high);
    const pre=own(ctx.createDelay(.12)), send=own(ctx.createGain());
    pre.delayTime.value=.035;
    send.gain.value=note.recorded ? 1.08 : 1.32;
    if (note.voiceFocus) {
      send.gain.setValueAtTime(.7,time+.035);
      send.gain.linearRampToValueAtTime(1.08,time+.38);
    }
    high.connect(pre);pre.connect(send);send.connect(wetSend);
    for (const [delay,side,amount] of [[.055,.79,.16],[.087,-.72,.12]]) {
      const wall=own(ctx.createDelay(.12)), pan=own(ctx.createStereoPanner()), level=own(ctx.createGain());
      wall.delayTime.value=delay;pan.pan.value=side;level.gain.value=amount;
      high.connect(wall);wall.connect(pan);pan.connect(level);
      level.connect(destination);level.connect(send);
    }
    if (!note.dotted) return .09;
    // Two finite taps of the gated, high-passed attack. Bypass the
    // cathedral return so the echoes never accumulate in its long tail.
    const eighth=45/note.bpm;
    for (const [multiple,side,cutoff,amount] of [[1,.51,3350,.185],[2,-.38,1900,.055]]) {
      const tap=own(ctx.createDelay(1)), shade=own(ctx.createBiquadFilter());
      const pan=own(ctx.createStereoPanner()), gain=own(ctx.createGain());
      tap.delayTime.value=multiple*eighth;
      shade.type='lowpass';shade.frequency.value=cutoff;shade.Q.value=-3;
      pan.pan.value=side;gain.gain.value=amount*(note.legato ? 1 : 1.25);
      high.connect(tap);tap.connect(shade);shade.connect(pan);pan.connect(gain);gain.connect(destination);
    }
    return 2*eighth;
  }

  function arpeggioAttack(note) {
    if (note.cathedral) return note.legato ? .006 : .004;
    return Math.min(note.legato ? .098 : .047,note.duration*.25);
  }

  // Let a few of the unfiltered saw's upper partials through. Mix a
  // different breath into each attack, centered on a harmonic of that
  // note. Both go through the same amplitude, pan, mute and room paths.
  function spectralSaw(own, ctx, saw, amp, note, time) {
    const end=time+note.duration;
    const noise=own(ctx.createBufferSource());
    const buffer=ctx.createBuffer(1,Math.ceil(note.duration*44100),44100);
    const samples=buffer.getChannelData(0), random=mulberry32(note.airSeed ^ 0x41495253);
    for (let i=0;i<samples.length;i++) samples[i]=random()*2-1;
    noise.buffer=buffer;

    const partials=own(ctx.createGain()), breath=own(ctx.createGain());
    const high=own(ctx.createBiquadFilter()), band=own(ctx.createBiquadFilter());
    const center=Math.round((5720+.82*note.cutoff)/note.freq)*note.freq;
    high.type='highpass';high.frequency.value=3600;high.Q.value=-2.5;
    band.type='bandpass';band.Q.value=1.55;
    band.frequency.setValueAtTime(center,time);
    band.frequency.exponentialRampToValueAtTime(center*.72,end);
    partials.gain.value=.16;
    // Round the noise onset behind the pitched attack. A held note can
    // open further than a short reply between hi-hat strokes.
    const level=note.legato ? .60 : .30;
    breath.gain.setValueAtTime(0,time);
    breath.gain.linearRampToValueAtTime(level,time+(note.legato ? .038 : .017));
    breath.gain.exponentialRampToValueAtTime(level*.4,end);
    saw.connect(partials);partials.connect(high);
    noise.connect(breath);breath.connect(high);
    high.connect(band);band.connect(amp);
    noise.start(time);noise.stop(end);
  }

  const soundingDuration = note => note.duration + (note.introRelease ?? 0);

  // Three synthetic singers share one written line. On selected notes
  // the right-hand part opens out into a quieter chord tone.
  function sungAhBuffer(ctx, note) {
    const sr=24000, gate=Math.ceil(note.duration*sr), n=Math.ceil(soundingDuration(note)*sr), hold=note.legato;
    const buffer=ctx.createBuffer(2,n,sr);
    const left=buffer.getChannelData(0), right=buffer.getChannelData(1);
    const random=mulberry32(note.airSeed^0x41484F50);
    const smooth=x=>{ x=clamp01(x); return x*x*(3-2*x); };
    const pole=b=>Math.exp(-Math.PI*b/sr);
    // Begin on an open /ɑ/. The envelope articulates each new note.
    // Leave the formants open on release so short notes keep the same vowel.
    const radii=[pole(123),pole(157),pole(210),pole(308),pole(368)];
    const c=new Float64Array(5), samples=new Float32Array(n);
    const center=note.pan||0;
    for (const voice of [0,-1,1]) {
      const answer=note.layered && voice===1 && note.answerHz!==undefined;
      const pitch=answer ? note.answerHz : note.freq;
      const width=1+voice*.052+.012*(random()-.5), onset=Math.abs(voice)*.005*random();
      const attack=(hold ? .044 : .022)+Math.abs(voice)*.004*random();
      // A delayed harmony cut from the open vowel. Short notes and
      // chord boundaries never move, and each cut fades at both edges.
      const pickup=answer ? 15/note.bpm : onset;
      const release=Math.min(note.duration*.37,hold ? .235 : .082);
      const vibrato=4.6+random(), phase0=6.28*random(), intake=.8+.35*random();
      const a=new Float64Array(5), b=new Float64Array(5), centers=[0,0,0,3670,4660];
      const closing=.098+.033*random();
      let phase=random(), period=1, intensity=1, pressure=0, energy=0, env2=0, air=0;
      let opening=0, step=0, vibratoDepth=0;
      for (let k=0;k<n;k++) {
        const t=k/sr, remaining=(n-1-k)/sr;
        if (!(k%48)) {
          opening=smooth((t-onset)/(hold ? .16 : .063))*smooth(remaining/release);
          const wave=Math.sin(phase0+2*Math.PI*vibrato*t);
          vibratoDepth=smooth((t-.085)/.29)*wave;
          const drift=.0014*Math.sin(18*t+phase0)+.0015*voice;
          step=pitch/sr*(1+drift+.0065*vibratoDepth);
          centers[0]=781+38*opening+12*wave;
          centers[1]=1240+37*opening+17*Math.sin(11*t+phase0);
          centers[2]=2680+65*opening;
          for (let j=0;j<5;j++) c[j]=2*radii[j]*Math.cos(2*Math.PI*centers[j]*width/sr);
        }
        phase+=step*period;
        if (phase>=1) {
          phase-=1; period=.995+.01*random(); intensity=.937+.126*random();
        }
        // A short closing phase excites the upper formants. Air noise
        // decreases as each singer opens into the vowel.
        const x=phase/.53, y=(phase-.53)/closing;
        const pulse=x<1 ? Math.sin(Math.PI*x) : y<1 ? -(.53/closing)*Math.sin(Math.PI*y) : 0;
        const white=2*random()-1;
        air+=.23*(white-air);
        pressure+=.27*(pulse*intensity-pressure);
        let v=pressure+intake*(.75+.44*(1-opening))*(white-air);
        for(let j=0;j<5;j++) {
          const r2=radii[j]*radii[j];
          v=(1-c[j]+r2)*v+c[j]*a[j]-r2*b[j];
          b[j]=a[j];a[j]=v;
        }
        const envelope=smooth((t-pickup)/attack)*smooth(remaining/release)*
          (1-(hold ? .24 : .19)*Math.min(t,note.duration)/note.duration+.052*vibratoDepth);
        samples[k]=envelope*(v+.21*(white-air));
        if (k<gate) {energy+=samples[k]*samples[k];env2+=envelope*envelope;}
      }
      const pan=center+.38*voice;
      const gain=(answer ? .53 : voice ? .47 : .68)*Math.sqrt(env2/Math.max(energy,1e-9));
      const l=gain*Math.sqrt((1-pan)/2),r=gain*Math.sqrt((1+pan)/2);
      for (let k=0;k<n;k++) {
        left[k]+=l*samples[k];right[k]+=r*samples[k];
      }
    }
    // Keep the score dynamics despite differences in formant alignment.
    let power=0;
    for(let k=0;k<gate;k++) power+=left[k]*left[k]+right[k]*right[k];
    const level=note.volume*(hold ? .337 : .268)*Math.sqrt(gate/Math.max(power,1e-9));
    for(let k=0;k<n;k++) {left[k]*=level;right[k]*=level;}
    return buffer;
  }

  function scheduleSungAh(ctx, destination, wetSend, note, time, previewBank) {
    if (!note.volume) return;
    const nodes=[], own=node=>{nodes.push(trackNode(ctx,node));return node;};
    try {
      const source=own(ctx.createBufferSource()), dry=own(ctx.createGain());
      const sung=note.sliceOf ? {...note,duration:note.sliceOf} : note;
      const vowel = note.recorded
        ? window.OpenAirVoice(ctx, sung, mulberry32(note.airSeed ^ 0x41485231), previewBank)
        : sungAhBuffer(ctx, note);
      if (note.sliceOf) {
        const size=Math.min(vowel.length,Math.ceil(note.duration*vowel.sampleRate));
        const clip=ctx.createBuffer(vowel.numberOfChannels,size,vowel.sampleRate);
        const fade=Math.min(size,Math.round(.012*vowel.sampleRate));
        for (let ch=0;ch<vowel.numberOfChannels;ch++) {
          const data=clip.getChannelData(ch);
          data.set(vowel.getChannelData(ch).subarray(0,size));
          for (let j=0;j<fade;j++) data[size-1-j]*=.5-.5*Math.cos(Math.PI*j/fade);
        }
        source.buffer=clip;
      } else source.buffer=vowel;
      dry.gain.value = note.recorded ? 1.34 : note.legato ? 1 : note.layered ? .93 : 1.12;
      // Fade the pitched release before the split so dry voice, room
      // and dotted echoes follow the same breath. The buffer ends at zero.
      let voice=source;
      if (note.introRelease) {
        voice=own(ctx.createGain());
        voice.gain.setValueAtTime(1,time+note.duration);
        voice.gain.exponentialRampToValueAtTime(.58,time+soundingDuration(note));
        source.connect(voice);
      }
      voice.connect(dry);dry.connect(destination);
      const tail=cathedralSend(own,ctx,voice,destination,wetSend,note,time);
      source.start(time);
      registerVoice(ctx,nodes,time+soundingDuration(note)+tail);
    } catch(error) {
      for (const node of nodes) {
        try {node.stop?.(time);} catch {}
        try {node.disconnect();} catch {}
        activeNodes.delete(node);
      }
      throw error;
    }
  }

  // One fixed-pitch saw with independent timbre and amplitude envelopes.
  function scheduleArpeggio(ctx, destination, wetSend, note, time) {
    if (!note.volume) return;
    const nodes=[], own=node=>{nodes.push(trackNode(ctx,node));return node;};
    try {
      const saw=own(ctx.createOscillator()), amp=own(ctx.createGain());
      const shade=own(ctx.createBiquadFilter()), edge=own(ctx.createBiquadFilter());
      const pan=own(ctx.createStereoPanner());
      const end=time+note.duration, peak=time+arpeggioAttack(note);
      saw.type='sawtooth';
      saw.frequency.value=note.freq;
      shade.type=edge.type='lowpass';
      shade.Q.value=-3;edge.Q.value=-3;
      shade.frequency.setValueAtTime(note.cutoff*.72,time);
      shade.frequency.linearRampToValueAtTime(note.cutoff,peak);
      shade.frequency.exponentialRampToValueAtTime(note.cutoff*.53,end);
      edge.frequency.value=note.cutoff*1.18;
      amp.gain.setValueAtTime(0,time);
      amp.gain.linearRampToValueAtTime(note.volume,peak);
      const sustain=note.cathedral ? (note.legato ? .36 : .16) : (note.legato ? .61 : .36);
      amp.gain.exponentialRampToValueAtTime(note.volume*sustain+1e-8,time+note.duration*.62);
      amp.gain.linearRampToValueAtTime(0,end);
      pan.pan.value=note.pan;
      saw.connect(shade);shade.connect(edge);
      let tail=0;
      if (note.cathedral) {
        const shelf=own(ctx.createBiquadFilter());
        shelf.type='highshelf';shelf.frequency.value=1850;shelf.gain.value=note.airSeed===undefined ? 2.3 : 4.8;
        edge.connect(shelf);shelf.connect(amp);
        if (note.airSeed!==undefined) spectralSaw(own,ctx,saw,amp,note,time);
        tail=cathedralSend(own,ctx,amp,destination,wetSend,note);
      } else {
        const send=own(ctx.createGain());
        send.gain.value=.29;
        edge.connect(amp);pan.connect(send);send.connect(wetSend);
      }
      amp.connect(pan);
      if (note.cathedral && !note.legato) {
        // Bring out the short lower answers without raising the room.
        const pluck=own(ctx.createGain());
        pluck.gain.value=1.55;
        pan.connect(pluck);pluck.connect(destination);
      } else pan.connect(destination);
      saw.start(time);saw.stop(end);
      registerVoice(ctx,nodes,end+tail);
    } catch (error) {
      for (const node of nodes) {
        try {node.stop?.(time);} catch {}
        try {node.disconnect();} catch {}
        activeNodes.delete(node);
      }
      throw error;
    }
  }

  function scheduleVowel(ctx,destination,wetSend,note,time) {
    const source=trackNode(ctx,ctx.createBufferSource());
    source.buffer=vowelBuffer(ctx,note);
    const send=trackNode(ctx,ctx.createGain());
    send.gain.value=.58;
    source.connect(destination);
    source.connect(send);
    send.connect(wetSend);
    source.start(time);
    source.stop(time+note.duration);
    registerVoice(ctx,[source,send],time+note.duration);
  }

  function scheduleModularOrgan(ctx, destination, wetSend, note, time) {
    const nodes = [], own = node => { nodes.push(trackNode(ctx, node)); return node; };
    try {
      const amp = own(ctx.createGain()), filter = own(ctx.createBiquadFilter());
      const lfo = own(ctx.createOscillator()), depth = own(ctx.createGain());
      const end = time + note.duration, envelope = note.envelope;
      const peak = Math.max(1e-8, note.volume);
      organEnvelope(amp.gain, peak, time, note.duration, envelope);
      filter.type = "lowpass"; filter.Q.value = 0.45;
      filter.frequency.setValueAtTime(note.organFilter.start, time);
      filter.frequency.linearRampToValueAtTime(note.organFilter.peak, time + envelope.attack + envelope.hold * 0.5);
      filter.frequency.linearRampToValueAtTime(note.organFilter.end, end);
      amp.connect(filter);
      if (note.roomSend !== undefined) {
        const send = own(ctx.createGain()); send.gain.value = note.roomSend;
        send.connect(wetSend); wetSend = send;
      }
      if (note.organFX) {
        const tone = highpassOutput(ctx, filter, note.highpassHz, own);
        connectOrganAir(ctx, tone, destination, wetSend, note, time, own);
      } else {
        // Preserve the earlier phaser and routing for version-9/10 scores.
        const output = createNoteDrift(ctx, destination, wetSend, time, note.duration, note.pan, note.panStart);
        const dry = own(ctx.createGain()), phased = own(ctx.createGain()), phaseDepth = own(ctx.createGain());
        dry.gain.value = 0.85; phased.gain.value = 0.15; phaseDepth.gain.value = 220;
        filter.connect(dry); dry.connect(output);
        let stage = filter;
        for (const frequency of [140, 320, 720, 1600]) {
          const allpass = own(ctx.createBiquadFilter());
          allpass.type = "allpass"; allpass.frequency.value = frequency; allpass.Q.value = 0.55;
          stage.connect(allpass); phaseDepth.connect(allpass.detune); stage = allpass;
        }
        stage.connect(phased); phased.connect(output);
        lfo.connect(phaseDepth);
      }
      lfo.type = "sine"; lfo.frequency.value = note.phaseRate; depth.gain.value = note.organFX?.restrained ? 0.6 : 1.2;
      lfo.connect(depth);
      const harmonics = note.organHarmonics, foundation = note.organFoundation ?? 0, sum = harmonics.reduce((a, b) => a + b, foundation);
      if (foundation) {
        const oscillator = own(ctx.createOscillator()), gain = own(ctx.createGain());
        oscillator.type = "sine"; oscillator.frequency.value = note.freq / 2; gain.gain.value = foundation / sum;
        oscillator.connect(gain); gain.connect(amp); oscillator.start(time); oscillator.stop(end);
      }
      harmonics.forEach((level, index) => {
        const oscillator = own(ctx.createOscillator()), gain = own(ctx.createGain());
        oscillator.type = "sine"; oscillator.frequency.value = note.freq * (index + 1);
        oscillator.detune.value = (index % 2 ? 1 : -1) * (note.organFX?.restrained ? 0.75 : 1.5);
        depth.connect(oscillator.detune);
        gain.gain.value = level / sum;
        oscillator.connect(gain); gain.connect(amp);
        oscillator.start(time); oscillator.stop(end);
      });
      lfo.start(time); lfo.stop(end);
      registerVoice(ctx, nodes, end);
      if (ctx !== audioContext) spatialStates.get(ctx).nodes.push(...nodes);
    } catch (error) {
      for (const node of nodes) {
        try { node.stop?.(time); } catch {}
        try { node.disconnect(); } catch {}
        activeNodes.delete(node);
      }
      throw error;
    }
  }

  // Granular sources are actual rendered bell gestures. Live playback and
  // WAV exports use the same shared, saturated grain mix.
  async function renderGranularSource(note) {
    const ctx = new OfflineAudioContext(1, 66150, 44100);
    initializeNoteDrift(ctx, 0);
    const dry = ctx.createGain(), silent = ctx.createGain();
    dry.connect(ctx.destination);
    try {
      renderGroup(ctx, dry, silent, { notes: [{ ...note, time: 0, pan: 0, panStart: 0, roomSend: 0 }] }, 0);
      const buffer = await ctx.startRendering();
      const reversed = ctx.createBuffer(1, buffer.length, buffer.sampleRate);
      reversed.getChannelData(0).set(Float32Array.from(buffer.getChannelData(0)).reverse());
      return { buffer, reversed };
    } finally { disposeNoteDrift(ctx); dry.disconnect(); silent.disconnect(); }
  }

  function scheduleGranularCloud(ctx, destination, wetSend, note, time) {
    const nodes = [], own = n => { nodes.push(trackNode(ctx, n)); return n; };
    try {
      const input = own(ctx.createGain()), high = own(ctx.createBiquadFilter());
      const shape = own(ctx.createWaveShaper()), grit = own(ctx.createGain()), clean = own(ctx.createGain());
      const low = own(ctx.createBiquadFilter()), send = own(ctx.createGain());
      high.type = "highpass"; high.frequency.value = 190; high.Q.value = -3;
      low.type = "lowpass"; low.frequency.value = 4300; low.Q.value = -3;
      const curve = new Float32Array(4097);
      for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(42 * (i / (curve.length - 1) * 2 - 1));
      shape.curve = curve; shape.oversample = "4x";
      grit.gain.value = 0.034; clean.gain.value = 0.22; send.gain.value = 0.55;
      input.connect(high); high.connect(shape); shape.connect(grit); grit.connect(low);
      high.connect(clean); clean.connect(low); low.connect(destination); low.connect(send); send.connect(wetSend);
      for (const grain of note.grains) {
        const pair = note.buffers[grain.sourceIndex];
        const source = own(ctx.createBufferSource()), amp = own(ctx.createGain()), pan = own(ctx.createStereoPanner());
        source.buffer = grain.reverse ? pair.reversed : pair.buffer;
        const scan = Math.min(grain.offset, pair.buffer.duration - grain.duration * grain.rate * 1.08 - 0.01);
        const offset = grain.reverse ? pair.buffer.duration - scan - grain.duration * grain.rate * 1.08 : scan;
        const start = time + grain.time, end = start + grain.duration;
        source.playbackRate.setValueAtTime(grain.rate, start);
        source.playbackRate.linearRampToValueAtTime(grain.rate * grain.glide, end);
        const attack = Math.min(0.004, grain.duration * 0.12), release = Math.min(0.009, grain.duration * 0.2);
        amp.gain.setValueAtTime(0, start); amp.gain.linearRampToValueAtTime(grain.level, start + attack);
        amp.gain.exponentialRampToValueAtTime(grain.level * 0.08, end - release); amp.gain.linearRampToValueAtTime(0, end);
        pan.pan.setValueAtTime(grain.pan, start); pan.pan.linearRampToValueAtTime(grain.panEnd, end);
        source.connect(amp); amp.connect(pan); pan.connect(input);
        source.start(start, offset); source.stop(end);
      }
      registerVoice(ctx, nodes, time + note.duration);
      if (ctx !== audioContext) spatialStates.get(ctx).nodes.push(...nodes);
    } catch (error) {
      for (const node of nodes) {
        try { node.stop?.(time); } catch {}
        try { node.disconnect(); } catch {}
        activeNodes.delete(node);
      }
      throw error;
    }
  }

  // =========================
  const openHats = new WeakMap(), kitGains = new WeakMap(), polishedKits = new WeakMap();

  // Rectify before summing to mono so panning and phase can't cancel the key.
  // Only the detector is filtered. The audio path has no lookahead or makeup.
  function gainReduction(ctx, own, source, hz, transfer) {
    const rectifier = own(ctx.createWaveShaper());
    rectifier.curve = new Float32Array([1, 0, 1]);
    const envelope = own(ctx.createBiquadFilter());
    envelope.channelCountMode = 'explicit';
    envelope.channelCount = 1;
    envelope.type = 'lowpass';
    envelope.frequency.value = hz;
    envelope.Q.value = 20 * Math.log10(.5); // Critically damped.
    const reduction = own(ctx.createWaveShaper());
    // AudioParam adds this nonpositive control signal to unity gain.
    const curve = new Float32Array(8193);
    for (let i = 1; i <= 4096; i++) curve[4096 + i] = transfer(i / 4096);
    reduction.curve = curve;
    source.connect(rectifier);
    rectifier.connect(envelope);
    envelope.connect(reduction);
    return reduction;
  }

  function compressKit(level) {
    // 1.35:1 above -28 dBFS, with a 4 dB soft knee and at most 0.75 dB of trim.
    const over = 20 * Math.log10(level) + 28;
    const excess = over < -2 ? 0 : over > 2 ? over : (over + 2) ** 2 / 8;
    return 10 ** (-Math.min(.75, excess * (1 - 1 / 1.35)) / 20) - 1;
  }

  function createDrumMix(ctx, state) {
    const own = node => { state.nodes.push(node); return node; };
    const kick = own(ctx.createGain()), gate = own(ctx.createGain());
    kick.gain.value = gate.gain.value = 1;
    const depth = 1 - 10 ** (-.9 / 20);
    gainReduction(ctx, own, kick, 15, level => -depth * Math.tanh(level / .025)).connect(gate);
    // One pair per bass channel, even for held notes and long offline renders.
    const inputs = new WeakMap();
    function bassInput(destination) {
      if (!inputs.has(destination)) {
        const input = own(ctx.createGain());
        input.gain.value = 1;
        gate.connect(input.gain);
        input.connect(destination);
        inputs.set(destination, input);
      }
      return inputs.get(destination);
    }
    // Mix B changes the direct bass stem, leaving its room feed and the
    // kick-driven sidechain alone. One fader covers notes held over a turn.
    const direct = own(ctx.createGain());
    direct.gain.value = 1;
    let output, until = -Infinity;
    function dryBassInput(destination) {
      const input = bassInput(destination);
      if (input !== output) {
        if (output) direct.disconnect();
        direct.connect(input);
        output = input;
      }
      return direct;
    }
    function halfTimeBar(time, bpm) {
      const gain = direct.gain, level = 10 ** (-1 / 20), edge = .02;
      if (Math.abs(time - until) < .03) {
        // The scheduler sees the next downbeat ahead of time. Extend the
        // plateau instead of letting the level pulse at each bar line.
        gain.cancelScheduledValues(until - edge - .001);
      } else {
        gain.setValueAtTime(1, time);
        gain.linearRampToValueAtTime(level, time + edge);
      }
      until = time + 240 / bpm;
      gain.setValueAtTime(level, until - edge);
      gain.linearRampToValueAtTime(1, until);
    }
    return { kick, gate, bassInput, dryBassInput, halfTimeBar, audible: true };
  }
  function kitEnvelopeAt(hit,time){
    const s=hit.shoulder;
    if(s&&time<s.at)return hit.peak*Math.pow(s.level/hit.peak,Math.max(0,time-hit.time)/(s.at-hit.time));
    const from=s?.at??hit.time,level=s?.level??hit.peak;
    return level*Math.pow(.0001/level,Math.max(0,time-from)/(hit.end-from));
  }
  function polishedKit(ctx,destination,foreground=false){
    if(polishedKits.has(destination))return polishedKits.get(destination);
    const nodes=[],own=n=>{nodes.push(trackNode(ctx,n));return n;};
    const input=own(ctx.createGain()),shape=own(ctx.createWaveShaper());
    // Unity small-signal gain, with a gently rounded knee at higher kit peaks.
    const curve=new Float32Array(4097);
    for(let i=0;i<curve.length;i++){const x=2*i/(curve.length-1)-1;curve[i]=Math.tanh(1.4*x)/1.4;}
    shape.curve=curve;shape.oversample='2x';
    const output=own(ctx.createGain());
    const drums = spatialStates.get(ctx).drums;
    let kick;
    input.connect(shape);
    if(foreground){
      output.gain.value=1;shape.connect(output);
      if (drums) {
        gainReduction(ctx, own, shape, 13, compressKit).connect(output.gain);
        kick = own(ctx.createGain());
        kick.gain.value = 1;
        kick.connect(drums.kick);
      }
    }else{
      const compressor=own(ctx.createDynamicsCompressor());
      compressor.threshold.value=-24;compressor.knee.value=12;compressor.ratio.value=1.5;
      compressor.attack.value=.015;compressor.release.value=.12;
      output.gain.value=.63; // Historical compressor gain compensation.
      shape.connect(compressor);compressor.connect(output);
    }
    const level=own(ctx.createGain());output.connect(level);level.connect(destination);
    if(ctx!==audioContext)spatialStates.get(ctx).nodes.push(...nodes);
    const kit = { input, level, kick };
    polishedKits.set(destination,kit);return kit;
  }
  // A short, bright room for the snare wires. Share one stereo impulse
  // per context. No signal from the hats or kick feeds this return.
  function wireRoom(ctx, drums) {
    if (drums.impulse) return drums.impulse;
    const sr = ctx.sampleRate;
    const ir = ctx.createBuffer(2, Math.ceil(sr*.33), sr);
    for (let ch=0; ch<2; ch++) {
      const samples = ir.getChannelData(ch);
      const random = mulberry32(482410+ch);
      const start = Math.ceil((.019+ch*.0015)*sr);
      let power = 0;
      for (let i=start; i<samples.length; i++) {
        const t = (i-start)/sr;
        const edge = Math.min(1,t/.012,(samples.length-1-i)/(.030*sr));
        samples[i] = (random()*2-1)*edge*Math.exp(-t/.068);
        power += samples[i]**2;
      }
      const gain = 1/Math.sqrt(power);
      for (let i=start; i<samples.length; i++) samples[i] *= gain;
    }
    drums.impulse = ir;
    return ir;
  }

  function snareAccent(ctx, own, note, time, peak, wires, pan, destination) {
    const ghost = note.duration < .12 || note.snarePickup;
    const end = time+note.duration, start = time+.003;
    // Let the original stick attack through before the extra body and snap.
    const accent = own(ctx.createGain()), skin = own(ctx.createOscillator());
    const tone = own(ctx.createGain()), snap = own(ctx.createBiquadFilter());
    skin.frequency.setValueAtTime(296,start);
    skin.frequency.exponentialRampToValueAtTime(182,start+.022);
    tone.gain.value = .72;
    snap.type = 'bandpass';
    snap.frequency.value = ghost ? 3100 : 3800;
    snap.Q.value = .85;
    skin.connect(tone); tone.connect(accent);
    wires.connect(snap); snap.connect(accent);
    // Hold the impact energy steady across different stroke lengths.
    const strength = peak*(ghost ? 1.65 : 2.6*Math.sqrt(.14/note.duration));
    accent.connect(pan);
    skin.start(start); skin.stop(end);

    const bright = own(ctx.createBiquadFilter()), room = own(ctx.createConvolver());
    const send = own(ctx.createGain()), tail = own(ctx.createGain());
    bright.type = 'highpass'; bright.frequency.value = 3010; bright.Q.value = -3;
    room.normalize = false;
    room.buffer = wireRoom(ctx, spatialStates.get(ctx).drums);
    snap.connect(bright); bright.connect(send); send.connect(room);
    for (const node of [accent, send]) {
      node.gain.setValueAtTime(0, time);
      node.gain.setValueAtTime(0, start);
      node.gain.linearRampToValueAtTime(strength,start+.002);
      node.gain.exponentialRampToValueAtTime(strength*.008,end-.002);
      node.gain.linearRampToValueAtTime(0,end);
    }
    const fade = time + (ghost ? .172 : note.duration+room.buffer.duration);
    const wet = 10**(-17/20)*(ghost ? .68 : 1);
    tail.gain.setValueAtTime(wet,time);
    tail.gain.setValueAtTime(wet,fade-(ghost ? .104 : .04));
    tail.gain.linearRampToValueAtTime(0,fade);
    room.connect(tail); tail.connect(destination);
    // Both paths run through the drummer's existing bus, fader and stop.
    kitGains.get(ctx).push({gain:accent.gain,time,end,peak:strength,zeroOnStop:true},
      {gain:tail.gain,time,end:fade,peak:wet,constant:true,zeroOnStop:true});
    return fade;
  }

  function scheduleKit(ctx, destination, note, time) {
    if (note.kind === 'kick' && note.halfTimeBass)
      spatialStates.get(ctx).drums?.halfTimeBar(time, note.bpm);
    if(note.kind==='kit-level'){
      const {level, kick} = polishedKit(ctx,destination,note.foregroundKit);
      for (const {gain} of kick ? [level, kick] : [level]) {
        if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(time);
        else{gain.cancelScheduledValues(time);gain.setValueAtTime(gain.value,time);}
        gain.linearRampToValueAtTime(note.level,time+.02);
      }
      return;
    }
    if(note.kind==='kit-stop'){
      for(const old of kitGains.get(ctx)||[])if(old.end>time){
        if(typeof old.gain.cancelAndHoldAtTime==='function')old.gain.cancelAndHoldAtTime(time);
        else{old.gain.cancelScheduledValues(time);old.gain.setValueAtTime(Math.max(.0001,old.constant?old.peak:kitEnvelopeAt(old,time)),time);}
        old.gain.linearRampToValueAtTime(note.kitDub || old.zeroOnStop ? 0 : .0001,time+.005);
      }
      kitGains.delete(ctx);openHats.delete(ctx);return;
    }
    const kit = note.kitPolish && polishedKit(ctx,destination,note.foregroundKit);
    if (kit) destination = kit.input;
    const nodes=[],own=n=>{nodes.push(trackNode(ctx,n));return n;};
    if(note.kind==='hat'&&note.quietHats){
      // Lower the complete closed/open voice, including every echo, together.
      const level=own(ctx.createGain());level.gain.value=.7;
      level.connect(destination);destination=level;
    }
    const end=time+note.duration, amp=own(ctx.createGain()), filter=own(ctx.createBiquadFilter());
    let releaseAt=end+(note.kitDelay?note.kitBeat+.03:.03);
    const pan=own(ctx.createStereoPanner());pan.pan.value=note.pan;
    filter.type='lowpass';filter.frequency.value=note.deepKick&&note.kind==='kick'?(note.mutedKick?160:note.foregroundKit?240:190):note.cutoff;filter.Q.value=note.deepKick&&note.kind==='kick'?-3.1:.5;
    if(note.kind==='hat' && note.hatShade !== undefined) filter.frequency.value *= 1 + .02 * note.hatShade;
    if(note.snarePickup){filter.frequency.value=2200;filter.Q.value=-.5;}
    const peak=(note.forwardKick&&note.kind==='kick'?10**(4/20):1)*(note.kind==='kick'?(note.kitGroove?.112:note.kit808?.032:.028):note.kind==='snare'?.025:note.kind==='ride'?.035:.018)*note.velocity*(note.windowGain??1)*(note.accentGain??1);
    const shoulder=note.forwardKick&&note.kind==='kick'?{at:time+(note.foregroundKit?Math.min(.08,note.duration*.6):.05),level:peak*(note.foregroundKit?.72:.6)}:
      note.foregroundKit&&note.kind==='hat'?{at:time+Math.min(.006,note.duration*.6),level:peak*.75}:
      note.kind==='ride'?{at:time+.012,level:peak*.65}:null;
    kitGains.set(ctx,[...(kitGains.get(ctx)||[]).filter(n=>n.end>time),{gain:amp.gain,time,peak,end,shoulder}]);
    amp.gain.setValueAtTime(.0001,time);amp.gain.linearRampToValueAtTime(peak,time+(note.snarePickup?.006:.0015));
    if(shoulder)amp.gain.exponentialRampToValueAtTime(shoulder.level,shoulder.at);
    amp.gain.exponentialRampToValueAtTime(.0001,end);
    if(note.mutedKick&&note.kind==='kick'){
      // Damp only the sustained body. The separate twelve-millisecond attack
      // still reaches the common amp at its original level and duration.
      const body=own(ctx.createGain()),tail=Math.min(.30,note.duration);
      body.gain.setValueAtTime(.82,time);
      body.gain.exponentialRampToValueAtTime(.62,time+Math.min(.035,tail*.2));
      body.gain.exponentialRampToValueAtTime(.12,time+tail*13/15);
      body.gain.linearRampToValueAtTime(0,time+tail);
      filter.connect(body);body.connect(amp);
    }else filter.connect(amp);
    amp.connect(pan);
    if(note.foregroundKit&&['kick','hat','ride'].includes(note.kind)){
      const dry=own(ctx.createGain());dry.gain.value=10**((note.kind==='kick'?6:note.kind==='ride'?20:14)/20);
      pan.connect(dry);dry.connect(destination);
      if (note.kind === 'kick' && kit?.kick) dry.connect(kit.kick);
    }else pan.connect(destination);
    if(note.kind==='kick') {
      const osc=own(ctx.createOscillator());osc.type='sine';
      if(note.kit808){
        // A short excitation falls into a longer, rounded sine body.
        osc.frequency.setValueAtTime(150,time);
        osc.frequency.exponentialRampToValueAtTime(note.deepKick?52:58,time+.012);
        osc.frequency.exponentialRampToValueAtTime(note.deepKick?42:48,time+.045);
      } else {
        osc.frequency.setValueAtTime(76,time);osc.frequency.exponentialRampToValueAtTime(44,time+.035);
      }
      osc.connect(filter);osc.start(time);osc.stop(end);
      if(note.kitGroove&&!note.kitDub){
        // Warm upper body makes the pulse audible beyond sub-bass playback.
        // All partials share the same muffled filter and click-free envelope.
        for(const [ratio,level] of (note.deepKick?[[2,note.mutedKick?.14:note.foregroundKit?.38:note.forwardKick?.24:.18],[3,note.mutedKick?.02:note.foregroundKit?.08:.035]]:[[2,.28],[3,.08],[4,.20],[5,.14],[6,.10]])){
          const body=own(ctx.createOscillator()),gain=own(ctx.createGain());
          body.type='sine';gain.gain.value=level;
          body.frequency.setValueAtTime(150*ratio,time);
          body.frequency.exponentialRampToValueAtTime((note.deepKick?52:58)*ratio,time+.012);
          body.frequency.exponentialRampToValueAtTime((note.deepKick?42:48)*ratio,time+.045);
          body.connect(gain);gain.connect(filter);body.start(time);body.stop(end);
        }
      }
      if(note.deepKick){
        // A separate brief attack preserves definition without
        // brightening the sustained sub body. The shared amp still mutes both.
        const attackSeconds=note.forwardKick?.012:.009;
        const strike=own(ctx.createOscillator()),tone=own(ctx.createBiquadFilter()),touch=own(ctx.createGain());
        strike.type='sine';strike.frequency.setValueAtTime(800,time);
        strike.frequency.exponentialRampToValueAtTime(180,time+attackSeconds);
        tone.type='lowpass';tone.frequency.value=1200;tone.Q.value=-3.1;
        touch.gain.setValueAtTime(.0001,time);touch.gain.linearRampToValueAtTime(note.forwardKick?.12:.07,time+.0008);
        touch.gain.exponentialRampToValueAtTime(.0001,time+attackSeconds);
        strike.connect(tone);tone.connect(touch);touch.connect(amp);
        strike.start(time);strike.stop(time+(note.forwardKick?.015:.012));
      }
    } else if(note.kind==='snare') {
      const noise=own(ctx.createBufferSource()),buffer=ctx.createBuffer(1,Math.ceil(note.duration*ctx.sampleRate),ctx.sampleRate);
      const data=buffer.getChannelData(0),rng=mulberry32(note.noiseSeed);
      for(let i=0;i<data.length;i++)data[i]=(rng()*2-1)*.8;
      const high=own(ctx.createBiquadFilter());high.type='highpass';high.frequency.value=900;high.Q.value=.5;
      noise.buffer=buffer;noise.connect(high);high.connect(filter);noise.start(time);noise.stop(end);
      if (spatialStates.get(ctx)?.drums?.snareRoom) {
        releaseAt = Math.max(releaseAt, snareAccent(ctx,own,note,time,peak,high,pan,destination));
      }
      for(const [frequency,level] of [[180,.45],[330,.2]]){
        const body=own(ctx.createOscillator()),gain=own(ctx.createGain());body.type='sine';
        body.frequency.setValueAtTime(frequency*1.1,time);body.frequency.exponentialRampToValueAtTime(frequency,time+.025);
        gain.gain.value=level;body.connect(gain);gain.connect(filter);body.start(time);body.stop(end);
      }
    } else if(note.kind==='ride') {
      // A short metallic tip attack over a longer, soft cymbal wash. This is
      // independent of open-hat choking and stays on the dry percussion bus.
      const high=own(ctx.createBiquadFilter());high.type='highpass';high.frequency.value=1800;high.Q.value=.6;high.connect(filter);
      for(const [frequency,level] of [[1177,.20],[1561,.14],[2047,.11],[2467,.08],[3229,.065],[4111,.05],[5449,.035],[6841,.02]]){
        const partial=own(ctx.createOscillator()),gain=own(ctx.createGain());
        partial.type='sine';partial.frequency.value=frequency;gain.gain.value=level;
        partial.connect(gain);gain.connect(high);partial.start(time);partial.stop(end);
      }
      const noise=own(ctx.createBufferSource()),buffer=ctx.createBuffer(1,Math.ceil(note.duration*ctx.sampleRate),ctx.sampleRate);
      const data=buffer.getChannelData(0),rng=mulberry32(note.noiseSeed);
      for(let i=0;i<data.length;i++)data[i]=(rng()*2-1)*.17;
      noise.buffer=buffer;noise.connect(high);noise.start(time);noise.stop(end);
    } else {
      const sources=[];
      let ringing=(openHats.get(ctx)||[]).filter(h=>h.end>time);
      if(!note.open){
        for(const old of ringing){
          const g=old.gain;
          if(typeof g.cancelAndHoldAtTime==='function')g.cancelAndHoldAtTime(time);
          else {g.cancelScheduledValues(time);g.setValueAtTime(Math.max(.0001,old.constant?old.peak:kitEnvelopeAt(old,time)),time);}
          g.exponentialRampToValueAtTime(.0001,time+note.choke);
          if(note.kitDub)for(const source of old.sources??[])source.stop(time+note.choke);
        }
        ringing=[];
      } else ringing.push({gain:amp.gain,time,peak,end,shoulder,sources});
      openHats.set(ctx,ringing);
      const high=own(ctx.createBiquadFilter());high.type='highpass';high.frequency.value=note.foregroundKit?5500:note.kitPolish?8500:note.kit808?7000:3400;high.Q.value=.6;high.connect(filter);
      const mix=own(ctx.createGain());mix.gain.value=note.kit808?.65:.13;
      if(note.kit808){
        const band=own(ctx.createBiquadFilter());band.type='bandpass';band.frequency.value=note.motion?window.OpenModular.motionHatCutoff(note.motion):10000;band.Q.value=.65;
        mix.connect(band);band.connect(high);
      } else mix.connect(high);
      const frequencies=note.kit808?[205,304,370,523,541,800]:[1,1.342,1.781,2.113,2.537,2.913].map(r=>2053*r);
      for(const frequency of frequencies){
        const o=own(ctx.createOscillator());sources.push(o);o.type='square';o.frequency.value=frequency;o.connect(mix);o.start(time);o.stop(end);
      }
      if(!note.kit808||note.kitDub||note.foregroundKit){
        const noise=own(ctx.createBufferSource()),buffer=ctx.createBuffer(1,Math.ceil(note.duration*ctx.sampleRate),ctx.sampleRate);
        const data=buffer.getChannelData(0),rng=mulberry32(note.noiseSeed);
        for(let i=0;i<data.length;i++)data[i]=(rng()*2-1)*(note.foregroundKit?.18:note.kitDub?.08:.35);
        sources.push(noise);
        noise.buffer=buffer;noise.connect(high);noise.start(time);noise.stop(end);
      }
      // A 5% tight, low-passed reflection, before the common choke envelope.
      const delay=own(ctx.createDelay(.1)),room=own(ctx.createGain()),lp=own(ctx.createBiquadFilter());
      delay.delayTime.value=.029;room.gain.value=.05;lp.type='lowpass';lp.frequency.value=5500;
      high.connect(delay);delay.connect(lp);lp.connect(room);room.connect(filter);
      if(note.kitGroove){
        // Eight cascaded repeats reproduce a 38% feedback decay. An acyclic
        // graph avoids browser-dependent cycle ordering in offline renders.
        const seconds=note.kitBeat*.75;
        releaseAt=end+seconds*8+.03;
        const sides=[-.6,.6].map(position=>{
          const stereo=own(ctx.createStereoPanner());stereo.pan.value=position;stereo.connect(destination);return stereo;
        });
        let previous=amp;
        for(let crossing=0;crossing<8;crossing++){
          const tap=own(ctx.createDelay(1)),tone=own(ctx.createBiquadFilter()),wet=own(ctx.createGain()),level=.24*Math.pow(.38,crossing);
          tap.delayTime.value=seconds;tone.type='lowpass';tone.frequency.value=8000;tone.Q.value=.6;
          wet.gain.setValueAtTime(level,time);
          if(note.hatResidue){
            tone.frequency.setValueAtTime(8000,time);
            tone.frequency.linearRampToValueAtTime(4500,releaseAt);
            wet.gain.linearRampToValueAtTime(0,releaseAt);
          }else{
            wet.gain.setValueAtTime(level,releaseAt-.025);
            wet.gain.linearRampToValueAtTime(.0001,releaseAt);
          }
          kitGains.get(ctx).push({gain:wet.gain,time,peak:level,end:releaseAt,constant:true});
          previous.connect(tap);tap.connect(tone);tone.connect(wet);wet.connect(sides[crossing%2]);previous=tone;
        }
      } else if(note.kitDelay){
        for(const [seconds,level,position] of [[note.kitBeat/2,.06,-.55],[note.kitBeat,.03,.55]]){
          const tap=own(ctx.createDelay(1)),tone=own(ctx.createBiquadFilter()),wet=own(ctx.createGain()),stereo=own(ctx.createStereoPanner());
          tap.delayTime.value=seconds;tone.type='lowpass';tone.frequency.value=6500;stereo.pan.value=position;
          wet.gain.setValueAtTime(level,time);amp.connect(tap);tap.connect(tone);tone.connect(wet);wet.connect(stereo);stereo.connect(destination);
          kitGains.get(ctx).push({gain:wet.gain,time,peak:level,end:end+seconds+.03,constant:true});
        }
      }
    }
    registerVoice(ctx,nodes,releaseAt);
    if(ctx!==audioContext)spatialStates.get(ctx).nodes.push(...nodes);
  }

  // A generation owns both its dry voice and its contribution to the SAME
  // room impulse. This lets a pivot groom a ringing tail without leaving
  // forbidden pitches behind in a shared convolver. Equal pitches reuse it.
  function initializeDubRoom(ctx, buffer, origin, endTime) {
    const modulators=[[220,.017,300],[640,.011,240],[1500,.009,180]].map(([frequency,rate,depth])=>{
      const osc=trackNode(ctx,ctx.createOscillator()),gain=trackNode(ctx,ctx.createGain());
      osc.type='sine';osc.frequency.value=rate;gain.gain.value=depth;osc.connect(gain);
      osc.start(origin);if(Number.isFinite(endTime))osc.stop(endTime);
      return {frequency,osc,gain};
    });
    spatialStates.get(ctx).dubRoom={buffer,origin,modulators,banks:new Map()};
  }
  function dubRoomBank(ctx,destination,note,time) {
    const state=spatialStates.get(ctx),room=state.dubRoom;
    for(const [id,old] of room.banks)if(old.until<ctx.currentTime-1)room.banks.delete(id);
    let bank=room.banks.get(note.voiceId);
    if(!bank){
      const nodes=[],own=n=>{nodes.push(trackNode(ctx,n));return n;};
      const dry=own(ctx.createGain()),wet=own(ctx.createGain()),mix=own(ctx.createGain());
      const send=own(ctx.createGain()),inputHP=createHighpass(ctx,60,own),pre=own(ctx.createDelay(.1));
      // Match automateMix's .12-density send and its original continuous rise.
      const target=.5625;send.gain.setValueAtTime(target*(1-Math.exp(-Math.max(0,time-room.origin)/2.5)),time);
      send.gain.setTargetAtTime(target,time,2.5);wet.connect(send);send.connect(inputHP);
      pre.delayTime.value=.015;inputHP.connect(pre);
      const blend=own(ctx.createGain());blend.gain.value=.1;blend.connect(pre);
      const modulationTargets=[];
      for(const mod of room.modulators){
        const filter=own(ctx.createBiquadFilter());filter.type='bandpass';filter.frequency.value=mod.frequency;filter.Q.value=1.2;
        mod.gain.connect(filter.detune);inputHP.connect(filter);filter.connect(blend);
        modulationTargets.push([mod.gain,filter.detune]);
      }
      nodes.push({disconnect(){for(const [gain,param] of modulationTargets){try{gain.disconnect(param);}catch{}}}});
      const reverb=own(ctx.createConvolver());reverb.buffer=room.buffer;pre.connect(reverb);
      // Disconnecting alone can retain the convolver's large native FFT state.
      // Clear it only after this generation's final tail/groom has completed.
      nodes.push({disconnect(){reverb.buffer=null;}});
      const low=own(ctx.createBiquadFilter());low.type='lowpass';low.frequency.value=4200;low.Q.value=.7;reverb.connect(low);
      const high=createHighpass(ctx,180,own),returned=own(ctx.createGain());returned.gain.value=REVERB_RETURN_LEVEL;
      low.connect(high);high.connect(returned);returned.connect(mix);dry.connect(mix);
      const groom=own(ctx.createBiquadFilter()),gain=own(ctx.createGain());groom.type='lowpass';groom.frequency.value=16000;groom.Q.value=0;
      mix.connect(groom);groom.connect(gain);gain.connect(destination);
      bank={dry,wet,low,groom,gain,nodes,sources:[],until:time,registration:null};room.banks.set(note.voiceId,bank);
      // Unbatched test/export contexts still own their complete graph.
      if(ctx!==audioContext&&!offlineVoices.has(ctx))state.nodes.push(...nodes);
    }
    const until=Math.max(bank.until,time+note.duration+window.OpenModular.DUB.tail);
    if(bank.gain.gain.cancelAndHoldAtTime)bank.gain.gain.cancelAndHoldAtTime(time);
    else{bank.gain.gain.cancelScheduledValues(time);bank.gain.gain.setValueAtTime(bank.registration?Math.max(0,Math.min(1,(bank.until-time)/.02)):1,time);}
    bank.gain.gain.linearRampToValueAtTime(1,time+.01);
    bank.gain.gain.setValueAtTime(1,until-.02);bank.gain.gain.linearRampToValueAtTime(0,until);
    bank.until=until;
    if(note.motion)automateRoomMotion(bank,note.motion,time);
    if(!bank.registration)bank.registration=registerVoice(ctx,bank.nodes,until,false);
    bank.registration.releaseAt=until+(offlineVoices.has(ctx)?1:.1);
    return bank;
  }
  // Only the post-convolver low-pass moves. Half-second audio-clock ramps
  // approximate the glacial sine without timers, steps, or dry-path sweeps.
  function automateRoomMotion(bank, motion, time) {
    if (bank.until <= time) return;
    const previous = bank.motionAutomation;
    if (previous && previous.motion.target === motion.target && previous.until >= bank.until &&
        Math.abs(window.OpenModular.motionLevel(previous.motion, time - previous.time) - motion.level) < 1e-9 &&
        Math.abs((previous.time - previous.motion.clock) - (time - motion.clock)) < 1e-8) return;
    bank.motionAutomation = { motion, time, until: bank.until };
    const param = bank.low.frequency;
    param.cancelScheduledValues(time);
    param.setValueAtTime(window.OpenModular.motionWetCutoff(motion), time);
    for (let t = time + .5; t < bank.until; t += .5)
      param.linearRampToValueAtTime(window.OpenModular.motionWetCutoff(motion, t - time), t);
    param.linearRampToValueAtTime(window.OpenModular.motionWetCutoff(motion, bank.until - time), bank.until);
    // Web Audio low/high-pass Q uses dB. -3.1 dB avoids a resonant bump.
    bank.low.Q.value = -3.1;
  }

  function scheduleDubTone(ctx,destination,note,time){
    const bank=dubRoomBank(ctx,destination,note,time),d=note.dub,end=time+note.duration;
    const nodes=[],sources=[],own=n=>{nodes.push(trackNode(ctx,n));return n;};
    const source=()=>{const osc=own(ctx.createOscillator());sources.push(osc);osc.type='sine';return osc;};
    const carrier=source(),body=source(),bodyGain=own(ctx.createGain()),amp=own(ctx.createGain()),filter=own(ctx.createBiquadFilter());
    carrier.frequency.value=note.freq;body.frequency.value=note.freq*d.ratio;
    // All non-transient sidebands stay harmonic, at conservative depth.
    bodyGain.gain.setValueAtTime(note.freq*d.index,time);
    bodyGain.gain.linearRampToValueAtTime(note.freq*Math.max(note.kind==='bass'?.12:.15,d.index*.65),end);
    body.connect(bodyGain);bodyGain.connect(carrier.frequency);
    amp.gain.setValueAtTime(0,time);amp.gain.linearRampToValueAtTime(note.volume,time+d.attack);
    const shoulder=time+d.attack+(note.duration-d.attack-d.release)*.3;
    amp.gain.exponentialRampToValueAtTime(Math.max(.000001,note.volume*d.body),shoulder);
    amp.gain.exponentialRampToValueAtTime(Math.max(.000001,note.volume*d.body*.12),end-d.release);
    amp.gain.linearRampToValueAtTime(0,end);
    filter.type='lowpass';filter.frequency.value=d.cutoff;filter.Q.value=0;
    carrier.connect(amp);amp.connect(filter);
    const pan=own(ctx.createStereoPanner()),level=own(ctx.createGain()),send=own(ctx.createGain());
    pan.pan.setValueAtTime(note.production.panStart,time);pan.pan.linearRampToValueAtTime(note.production.panEnd,end);
    level.gain.value=Math.SQRT2;send.gain.value=note.production.roomSend;
    filter.connect(pan);pan.connect(level);level.connect(bank.dry);level.connect(send);send.connect(bank.wet);
    carrier.start(time);carrier.stop(end);body.start(time);body.stop(end);
    if(d.transientIndex){
      const strike=own(ctx.createOscillator()),index=own(ctx.createGain());strike.type='sine';strike.frequency.value=note.freq*d.transientRatio;
      index.gain.setValueAtTime(note.freq*d.transientIndex,time);
      index.gain.exponentialRampToValueAtTime(note.freq*.001,time+d.transientDecay);
      index.gain.linearRampToValueAtTime(0,time+d.transientDecay+d.transientRelease);
      strike.connect(index);index.connect(carrier.frequency);strike.start(time);strike.stop(time+d.transientDecay+d.transientRelease);
    }
    const registration=registerVoice(ctx,nodes,end);bank.sources=bank.sources.filter(s=>s.end>time);
    bank.sources.push({sources,end,registration});
    if(ctx!==audioContext&&!offlineVoices.has(ctx))spatialStates.get(ctx).nodes.push(...nodes);
  }
  function scheduleDubDamp(ctx,note,time){
    const room=spatialStates.get(ctx).dubRoom;
    for(const id of note.targets){
      const bank=room.banks.get(id);if(!bank)continue;
      const end=time+note.duration,gain=bank.gain.gain;
      if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(time);
      else{gain.cancelScheduledValues(time);gain.setValueAtTime(Math.max(0,Math.min(1,(bank.until-time)/.02)),time);}
      gain.linearRampToValueAtTime(0,end);
      bank.groom.frequency.setValueAtTime(16000,time);bank.groom.frequency.exponentialRampToValueAtTime(note.cutoff,end);
      bank.until=Math.min(bank.until,end);bank.registration.releaseAt=bank.until+(offlineVoices.has(ctx)?1:.1);
      for(const part of bank.sources)if(part.end>end){
        for(const osc of part.sources){try{osc.stop(end);}catch{}}
        part.registration.releaseAt=end+(offlineVoices.has(ctx)?1:.1);
      }
    }
  }

  function renderGroup(ctx, defaultMaster, defaultSend, group, origin) {
    // Named rooms already route by member in renderLive. Only the quintet
    // monitor and its offline stems route individual notes by instrument.
    const channels = ctx === audioContext ? bus?.instrumentChannels : stemBuses.get(ctx);
    if(group.spectralMotion){
      const bank=spatialStates.get(ctx).referenceRoom;
      bank.until=Math.max(bank.until,...group.notes.map(n=>origin+n.time+n.duration+window.OpenModular.TAIL));
      automateRoomMotion(bank,group.spectralMotion,origin+group.time);
    }
    for (const note of group.notes) {
      const channel = channels?.get(instrumentFor(note.kind));
      const master = channel?.dry ?? defaultMaster;
      const wetSend = channel?.wet ?? defaultSend;
      const time = origin + note.time;
      if(note.motion&&spatialStates.get(ctx).dubRoom)for(const bank of spatialStates.get(ctx).dubRoom.banks.values())
        automateRoomMotion(bank,note.motion,time);
      if(note.kind==='voice-damp')scheduleDubDamp(ctx,note,time);
      else if(note.dub)scheduleDubTone(ctx,master,note,time);
      else if (note.kind === "kick" || note.kind === "hat" || note.kind === "snare" || note.kind === "ride" || (note.kind === "kit-stop" || note.kind === "kit-level")) {
        scheduleKit(ctx, master, note, time);
      } else if (note.kind === "bell") {
        scheduleNote(ctx, master, wetSend, note.freq, time, note.duration, note.volume, 0, 0, note);
      } else if (note.kind === "arpeggio") {
        if (note.sungAh) scheduleSungAh(ctx,master,wetSend,note,time);
        else scheduleArpeggio(ctx,master,wetSend,note,time);
      } else if (note.kind === "vowel") {
        scheduleVowel(ctx,master,wetSend,note,time);
      } else if (note.kind === "organ") {
        if (note.vowel) {
          const hint=note.vowel.part==='hint';
          const blend=trackNode(ctx,ctx.createGain());
          const direct=trackNode(ctx,ctx.createGain());
          for (const path of [blend,direct]) {
            path.gain.setValueAtTime(1,time);
            path.gain.linearRampToValueAtTime(hint?.82:.24,time+note.duration*.33);
            path.gain.linearRampToValueAtTime(1,time+note.duration*.90);
          }
          direct.connect(master); blend.connect(wetSend);
          scheduleModularOrgan(ctx,direct,blend,note,time);
          registerVoice(ctx,[direct,blend],time+note.duration);
          const voice = channels?.get('voice');
          scheduleVowel(ctx, voice?.dry ?? master, voice?.wet ?? wetSend, {...note,...note.vowel,
            volume:note.volume*(hint?.36:.88),pan:note.pan*.7},time);
        } else scheduleModularOrgan(ctx, master, wetSend, note, time);
      } else if (note.kind === "granular") {
        scheduleGranularCloud(ctx, master, wetSend, note, time);
      } else {
        scheduleBassVoice(ctx, master, wetSend, note.freq, time, note.duration, note.volume, rand, note);
      }
    }
  }

  function nextLiveGroup() {
    if (liveCursor < sessionSnapshot.groups.length) return sessionSnapshot.groups[liveCursor++];
    return sessionSnapshot.continuation?.next() || null;
  }

  function scheduler() {
    if (!isPlaying || !audioContext || !bus) return;
    const now = audioContext.currentTime;
    const boundary = now + LOOKAHEAD;
    let events = 0;
    while (liveNextGroup && events++ < MAX_EVENTS_PER_TICK) {
      // Keep the next phrase event after a stall, with no overdue-node backlog.
      // This shift belongs only to live playback, never to the stored score.
      const earliest = Math.min(liveNextGroup.time, ...liveNextGroup.notes.map(n => n.time));
      const start = sessionStartTime + liveTimeShift + earliest;
      if (start < now) liveTimeShift += now + 0.05 - start;
      if (sessionStartTime + liveTimeShift + liveNextGroup.time >= boundary) break;
      renderGroup(audioContext, bus.masterInput, bus.reverbSend, liveNextGroup, sessionStartTime + liveTimeShift);
      if (liveNextGroup.ending) { liveNextGroup = null; beginNaturalEnd(); return; }
      liveNextGroup = nextLiveGroup();
    }
  }

  function handleVisibilityChange(e) {
    if (!isMobileDevice()) return;

    const type = e?.type || "";
    const isBackgrounding =
      document.hidden ||
      type === "pagehide" ||
      type === "freeze" ||
      type === "blur";

    if (!isBackgrounding) return;

    if (isPlaying || isEndingNaturally || bus || audioContext) {
      closeCtxAfterStop = true;
      stopAllManual(true, "Stopped (background)");
      closeCtxAfterStop = false;
    }
  }

  // =========================
  // CONTROLS
  // =========================
  async function startFromUI() {
    return startPerformance();
  }

  async function startPerformance(replay = null) {
    if (disposed) return;
    let request = ++startRequest;
    try {
      ensureAudioContext();
      const ctx = audioContext;
      if (ctx.state === "suspended") await ctx.resume();
      if (request !== startRequest || audioContext !== ctx) return;
      if (ctx.state !== "running") throw new Error("Audio context is not running");

      stopAllManual(true);
      request = startRequest;

      isEndingNaturally = false;
      const seed = replay ? replay.seed : (crypto?.getRandomValues ? crypto.getRandomValues(new Uint32Array(1))[0] : Date.now()) >>> 0;
      let tone = replay ? replay.tone : Number($("tone")?.value ?? 110);
      if (!Number.isFinite(tone)) tone = 110;
      tone = Math.round(Math.max(110, Math.min(200, tone)));
      const duration = replay ? replay.duration : $("songDuration")?.value ?? "short";
      const engine = replay?.engine ?? ENGINE_VERSION;
      const performance = createPerformance(seed, tone, duration, engine);
      buildMixBus(seed);
      setSeed(seed);
      // Created once per run; exports keep this ID even after Stop or a new Play.
      const runId = `${seedHex(seed)}-${Date.now().toString(36)}`;
      sessionSnapshot = Object.freeze({ ...performance, sampleRate: replay?.sampleRate ?? ctx.sampleRate,
        runId, engine });
      if (replay) {
        applyControls({ tone, songDuration: duration });
        saveState(readControls());
      }
      if ($("replayLinkFallback")) $("replayLinkFallback").hidden = true;
      updateReplayControls();
      liveCursor = 0;
      liveTimeShift = 0;
      liveNextGroup = nextLiveGroup();
      isPlaying = true;
      sessionStartTime = bus.origin;
      automateMix(bus.masterGain, bus.reverbSend, sessionStartTime, performance.density);
      if (bridgeAudioEl) bridgeAudioEl.play().catch(()=>{});

      setButtonState("playing");
      replayStatus(replay?.partial
        ? `Playing seed ${seedHex(seed)} with the selected root tone and length (engine ${engine}). ${replay.legacy ? "An older filename assumes engine 1 but cannot verify the original settings or engine." : "A seed alone does not include the original settings; keep a replay link or full filename to preserve this version."}`
        : `${replay ? "Replaying" : "Playing"} seed ${seedHex(seed)}. You can copy its replay link or export it below.`);

      if (timerInterval) clearInterval(timerInterval);
      timerInterval = setInterval(scheduler, SCHEDULER_INTERVAL_MS);
      scheduler();
    } catch (error) {
      if (request === startRequest) {
        stopAllManual(true);
        replayStatus("Playback could not start. Try again.");
      }
    }
  }

  function stopAllManual(instant = false, statusMsg = "Stopped") {
    startRequest++;
    clearTimeout(teardownTimer);
    teardownTimer = null;
    isPlaying = false; 
    isEndingNaturally = false;
    liveNextGroup = null;
    if (timerInterval) clearInterval(timerInterval);

    stopRecording();

    if (!instant && bus?.masterGain && audioContext) {
        const t = audioContext.currentTime;
        try {
            bus.masterGain.gain.cancelScheduledValues(t);
            bus.masterGain.gain.setValueAtTime(bus.masterGain.gain.value, t);
            bus.masterGain.gain.linearRampToValueAtTime(0, t + 0.10);
        } catch {}
        const stoppedBus = bus;
        teardownTimer = setTimeout(() => {
          if (bus === stoppedBus) teardownBusHard();
        }, 150);
    } else {
        teardownBusHard();
    }

    if (instant && closeCtxAfterStop && audioContext) {
        try { audioContext.close(); } catch {}
        audioContext = null; 
    }

    setButtonState("stopped");
    announce(statusMsg);
    if (!isExporting && sessionSnapshot && $("replayStatus"))
      $("replayStatus").textContent = sessionSnapshot.modular
        ? `${statusMsg}. The loaded ensemble score remains available.`
        : `${statusMsg}. Seed ${seedHex(sessionSnapshot.seed)} remains available to share or export.`;
  }

  function beginNaturalEnd() {
    isEndingNaturally = true;
    isPlaying = false; 
    if (timerInterval) clearInterval(timerInterval);
    // The final notes and reverb are still audible. Keep the playing UI and
    // controls locked until cleanupFinishedVoices completes the audio tail.
  }

  // =========================
  // EXPORT WAV (The current performance)
  // =========================
  let isExporting = false;
  function exportStatus(message, finished = false) {
    if (disposed) return;
    replayStatus(message);
    clearTimeout(exportTitleTimer);
    document.title = `${message} — ${idleTitle}`;
    if (finished) exportTitleTimer = setTimeout(() => {
      document.title = idleTitle;
      exportTitleTimer = null;
    }, 10000);
  }

  async function renderWavExport() {
    if (disposed) return;
    if (!sessionSnapshot) { exportStatus("Press Play once before exporting", true); return; }
    if (isExporting) { announce("WAV export already in progress"); return; }
    isExporting = true;
    updateReplayControls();
    exportStatus("Preparing WAV");
    try {
      await renderWavSession({ ...sessionSnapshot });
    } catch (error) {
      exportStatus("WAV export failed. Retry or start a shorter run", true);
      console.error("WAV export failed", error);
    } finally {
      isExporting = false;
      if (!disposed) updateReplayControls();
    }
  }

  function automateMix(master, send, origin, density) {
    master.gain.setValueAtTime(0, origin);
    master.gain.linearRampToValueAtTime(MASTER_VOL, origin + 0.1);
    const targetSend = 0.65 - 0.25 * clamp01((density - 0.05) / 0.20);
    send.gain.setTargetAtTime(targetSend, origin, 2.5);
  }

  function shortBreath(node, origin, breath) {
    const {gap,end}=breath;
    node.gain.setValueAtTime(1,origin+gap-.045);
    node.gain.linearRampToValueAtTime(0,origin+gap);
    node.gain.setValueAtTime(0,origin+end-.012);
    node.gain.linearRampToValueAtTime(1,origin+end);
  }

  async function renderWavSession(sessionSnapshot) {
    const sampleRate = sessionSnapshot.sampleRate;
    const exportDuration = sessionSnapshot.exportDuration;
    const offlineCtx = new OfflineAudioContext(2, Math.ceil(sampleRate * exportDuration), sampleRate);
    const nodes = new Set(), own = node => { nodes.add(node); return node; };
    offlineNodes.set(offlineCtx, nodes);
    // Legacy exports still schedule upfront; ownership does not change timing.
    offlineVoices.set(offlineCtx, []);
    let renderedBuffer, offlineResonators, renderingFailure, offlineReverb;
    try {
      const offlineMaster = own(offlineCtx.createGain());
      offlineMaster.gain.value = MASTER_VOL;
      const offlinePreDelay = own(offlineCtx.createDelay(0.1));
      offlinePreDelay.delayTime.value = 0.015;
      offlineReverb = own(offlineCtx.createConvolver());
      // The same deterministic room at the session's native sample rate.
      const roomProfile = sessionSnapshot.roomProfile ?? "classic";
      offlineReverb.buffer = createImpulseResponse(offlineCtx, 0, false, sessionSnapshot.roomSeconds ?? 10, roomProfile);
      const offlineReverbLP = own(offlineCtx.createBiquadFilter());
      offlineReverbLP.type = "lowpass";
      offlineReverbLP.frequency.value = 4200;
      offlineReverbLP.Q.value = 0.7;
      const offlineSend = own(offlineCtx.createGain());
      offlineSend.gain.value = 0;
      const offlineReturn = own(offlineCtx.createGain());
      offlineReturn.gain.value = REVERB_RETURN_LEVEL;

      let masterInput = sessionSnapshot.highpass ? createHighpass(offlineCtx, 12, own) : offlineMaster;
      if (sessionSnapshot.highpass) masterInput.connect(offlineMaster);
      offlineMaster.connect(offlineCtx.destination);
      initializeNoteDrift(offlineCtx, sessionSnapshot.seed, sessionSnapshot.drumMix);
      if(sessionSnapshot.modular&&sessionSnapshot.version>=39&&sessionSnapshot.version<=40)initializeDubRoom(offlineCtx,offlineReverb.buffer,0,exportDuration);
      if(sessionSnapshot.modular&&[41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58].includes(sessionSnapshot.version))spatialStates.get(offlineCtx).referenceRoom={low:offlineReverbLP,until:0};
      const sendOutput = highpassOutput(offlineCtx, offlineSend, sessionSnapshot.highpass ? 60 : 0, own);
      sendOutput.connect(offlinePreDelay);
      offlineResonators = createMovingResonators(offlineCtx, sendOutput, offlinePreDelay, exportDuration,
        roomProfile === "spectral" ? undefined : offlineMaster, 0, roomProfile);
      offlinePreDelay.connect(offlineReverb);
      offlineReverb.connect(offlineReverbLP);
      highpassOutput(offlineCtx, offlineReverbLP, sessionSnapshot.highpass ? (sessionSnapshot.version >= 34 ? 180 : 40) : 0, own).connect(offlineReturn);
      offlineReturn.connect(masterInput);
      if (sessionSnapshot.breath) {
        const dry = own(offlineCtx.createGain());
        dry.connect(masterInput);
        shortBreath(dry,0,sessionSnapshot.breath);
        masterInput = dry;
      }
      automateMix(offlineMaster, offlineSend, 0, sessionSnapshot.density);
      if (sessionSnapshot.part && sessionSnapshot.part !== 'mix')
        exportBuses(offlineCtx, sessionSnapshot.part, masterInput, offlineSend, own);
      if (sessionSnapshot.modular && sessionSnapshot.version >= 25 && typeof offlineCtx.suspend === "function" && typeof offlineCtx.resume === "function") {
        // Keep a bounded amount of future sound in the graph, retaining one
        // continuous room and modulation clock throughout a long render.
        let rejectRendering;
        renderingFailure = new Promise((resolve, reject) => { rejectRendering = reject; });
        let cursor = 0;
        const scheduleUntil = end => {
          while (cursor < sessionSnapshot.groups.length && sessionSnapshot.groups[cursor].time < end)
            renderGroup(offlineCtx, masterInput, offlineSend, sessionSnapshot.groups[cursor++], 0);
        };
        const batchSeconds = sessionSnapshot.version >= 40 ? 5 : 25;
        const lookaheadSeconds = sessionSnapshot.version >= 40 ? 10 : 30;
        scheduleUntil(lookaheadSeconds);
        for (let boundary = batchSeconds; boundary < exportDuration; boundary += batchSeconds) {
          offlineCtx.suspend(boundary).then(() => {
            const voices = offlineVoices.get(offlineCtx);
            if (!voices) return; // A failed render may already have been disposed.
            for (const voice of voices) if (voice.releaseAt < offlineCtx.currentTime)
              for (const node of voice.nodes) { node.disconnect(); nodes.delete(node); }
            offlineVoices.set(offlineCtx, voices.filter(v => v.releaseAt >= offlineCtx.currentTime));
            scheduleUntil(boundary + lookaheadSeconds);
            const percent = Math.floor(100 * boundary / exportDuration);
            if (sessionSnapshot.part) sessionSnapshot.progress?.(percent);
            else exportStatus(`Rendering WAV · ${percent}%`);
            return offlineCtx.resume();
          }).catch(error => {
            if (offlineVoices.has(offlineCtx)) rejectRendering(error);
          });
        }
      } else for (const group of sessionSnapshot.groups) renderGroup(offlineCtx, masterInput, offlineSend, group, 0);
      if (!sessionSnapshot.part) exportStatus("Rendering WAV");
      const rendering = offlineCtx.startRendering();
      renderedBuffer = await (renderingFailure ? Promise.race([rendering, renderingFailure]) : rendering);
    } finally {
      offlineVoices.delete(offlineCtx);
      offlineNodes.delete(offlineCtx);
      stemBuses.delete(offlineCtx);
      try { offlineResonators?.dispose(); } catch {}
      try { disposeNoteDrift(offlineCtx); } catch {}
      for (const node of nodes) {
        if (!renderedBuffer) { try { node.stop?.(offlineCtx.currentTime); } catch {} }
        try { node.disconnect(); } catch {}
      }
      nodes.clear();
      // Release the long impulse before encoding or beginning another export.
      if (offlineReverb) { try { offlineReverb.buffer = null; } catch {} }
    }
    if (disposed) return;
    // Never trim individual parts. All files end on the same room-tail frame.
    if (sessionSnapshot.part) return stereo24(renderedBuffer);
    exportStatus("Encoding WAV");
    let encodedBuffer = renderedBuffer;
    if (sessionSnapshot.modular && sessionSnapshot.version >= 16) {
      const channels = Array.from({ length: renderedBuffer.numberOfChannels }, (_, ch) => renderedBuffer.getChannelData(ch));
      const length = window.OpenModular.exportFrameLength(channels, sampleRate,
        Math.ceil(sessionSnapshot.minimumExportDuration * sampleRate));
      if (length < renderedBuffer.length) {
        // Only the final 50 ms of sub-threshold sound is tapered to exact zero.
        const fade = Math.min(Math.ceil(sampleRate * 0.05), length);
        // Native convolution can move the final -80 dB crossing by a frame.
        // Keep the original taper and pad only silence to a render quantum.
        const padded = sessionSnapshot.version >= 70
          ? Math.min(renderedBuffer.length, Math.ceil(length / 128) * 128) : length;
        encodedBuffer = { length: padded, sampleRate, numberOfChannels: channels.length,
          copyFromChannel(target, ch, offset) {
            target.set(channels[ch].subarray(offset, offset + target.length));
            for (let i = Math.max(0, length - fade - offset); i < target.length; i++)
              target[i] *= Math.max(0, (length - 1 - offset - i) / fade);
          } };
      }
    }
    const wavBlob = await bufferToWave(encodedBuffer);
    if (disposed) return;
    const url = URL.createObjectURL(wavBlob);
    const a = document.createElement("a");
    a.style.display = "none";
    a.href = url;
    a.download = sessionSnapshot.filename || exportFilename(sessionSnapshot, Date.now());
    let cleanupTimer;
    const cleanup = () => {
      clearTimeout(cleanupTimer);
      pendingDownloads.delete(cleanup);
      try { document.body.removeChild(a); } catch {}
      URL.revokeObjectURL(url);
    };
    pendingDownloads.add(cleanup);
    try {
      document.body.appendChild(a);
      a.click();
    } catch (error) { cleanup(); throw error; }
    // Give browsers time to acquire large downloads before releasing the Blob.
    cleanupTimer = setTimeout(cleanup, 60000);
    exportStatus("WAV downloaded", true);
  }

  function bufferToWave(abuffer) {
    return new Promise((resolve, reject) => {
      if (disposed) { reject(new Error("Player disposed")); return; }
      // Keep this cache tag aligned with the player.html asset tags.
      const worker = new Worker("wav-worker.js?v=1.0");
      let offset = 0;
      let finished = false;
      let idleTicks = 0;
      // Count foreground checks, not elapsed wall time: a frozen/background tab
      // must not turn a healthy encoder into a timeout when it resumes.
      const watchdog = setInterval(() => {
        if (document.hidden) { idleTicks = 0; return; }
        if (++idleTicks >= 30) finish(new Error("WAV encoder stopped responding"));
      }, 1000);
      const cancel = () => finish(new Error("Player disposed"));
      cancelEncoders.add(cancel);
      function finish(error, blob) {
        if (finished) return;
        finished = true;
        clearInterval(watchdog);
        cancelEncoders.delete(cancel);
        worker.onmessage = worker.onerror = worker.onmessageerror = null;
        worker.terminate();
        if (error) reject(error);
        else resolve(blob);
      }
      worker.onerror = (event) => {
        event.preventDefault();
        finish(new Error("WAV encoder failed"));
      };
      worker.onmessageerror = () => finish(new Error("WAV encoder message failed"));
      worker.onmessage = ({ data }) => {
        if (finished) return;
        idleTicks = 0;
        if (data.type === "error") { finish(new Error(data.message)); return; }
        if (data.type === "done") { finish(null, data.blob); return; }
        if (data.type !== "ready") { finish(new Error("Invalid WAV encoder response")); return; }
        try {
          // Copy and transfer one small chunk at a time. AudioBuffer-owned
          // storage stays intact; the UI never scans the entire recording.
          const count = Math.min(65536, abuffer.length - offset);
          if (count <= 0) throw new Error("Unexpected WAV encoder request");
          const channels = Array.from({ length: abuffer.numberOfChannels }, (_, ch) => {
            const samples = new Float32Array(count);
            abuffer.copyFromChannel(samples, ch, offset);
            return samples;
          });
          worker.postMessage({ type: "samples", offset, channels }, channels.map(ch => ch.buffer));
          offset += count;
        } catch (error) { finish(error); }
      };
      try {
        worker.postMessage({ type: "start", length: abuffer.length,
          sampleRate: abuffer.sampleRate, channels: abuffer.numberOfChannels });
      } catch (error) { finish(error); }
    });
  }

  // The modular page reuses the existing bell, bass, room, and WAV renderer.
  // The solo page never installs this adapter or changes its musical generator.
  function initializeModularAudio() {
    if (document.body?.dataset?.modular !== "true") return;
    let currentVersion = window.OpenModular.VERSION;
    const granularSources = new Map();
    const hasGranular = groups => groups.some(g => g.notes.some(n => n.kind === "granular"));
    async function prepareGranular(groups) {
      for (const note of groups.flatMap(g => g.notes).filter(n => n.kind === "granular")) {
        // At most five small source renders run at once; cache memory is bounded
        // even during Infinite listening and repeated exports.
        note.buffers = await Promise.all(note.sources.map(source => {
          const key = JSON.stringify(source);
          if (!granularSources.has(key)) {
            const pending = renderGranularSource(source).catch(error => { granularSources.delete(key); throw error; });
            granularSources.set(key, pending);
            if (granularSources.size > 32) granularSources.delete(granularSources.keys().next().value);
          }
          return granularSources.get(key);
        }));
      }
    }
    function planEvent(event, time, version = currentVersion) {
      const hatShade = version >= 58 ? event.hatShade : undefined;
      const hatResidue = version >= 58 && event.hatResidue === true;
      const bellSwell = version >= 56 ? event.bellSwell : undefined;
      const softBell = version >= 48 && version <= 58;
      const warmBell = softBell && version >= 49 && version !== 50;
      const gentleBell = version === 50;
      const deepKick = version >= 43;
      const forwardKick = version >= 44;
      const foregroundKit = version >= 45;
      const mutedKick = version >= 46;
      const quietHats = version >= 52;
      const snarePickup = version >= 54 && event.snarePickup === true;
      const organBloom = version >= 53 && version < 59 ? event.organBloom ?? 0 : 0;
      const fixedRoom = version >= 59;
      const layered = version===77 || version===78;
      const recorded = version===79 || version===80;
      const closer = version===79 && window.OpenAirVoiceSource?.focused;
      const sungAh = version===75 || version===76 || layered || recorded;
      const dotted = version===73 || version===74 || sungAh;
      const spectralSawVoice = version===71 || dotted;
      const cathedral = version===70 || spectralSawVoice;
      const singing = version===67 || version===68 || version===69 || cathedral;
      const reference = [41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,67,68,69,70,71,73,74,75,76,77,78,79,80].includes(version);
      if(reference)version=version>=42?37:36;
      const random = mulberry32(event.seed);
      const spatial = mulberry32((event.seed ^ 0x57E2E0) >>> 0);
      const timbre = mulberry32((event.seed ^ 0x54494D42) >>> 0);
      const harmonicBell = timbre() < (version >= 10 ? 0.35 : 0.8);
      const color = mulberry32((event.seed ^ 0x4F524743) >>> 0);
      const effects = mulberry32((event.seed ^ 0x4F524746) >>> 0);
      const organHarmonics = [1, 0.45 + color() * 0.08, 0.24 + color() * 0.08,
        0.12 + color() * 0.06, 0.04 + color() * 0.025, 0.025 + color() * 0.015];
      const organFilter = { start: 1200 + color() * 400, peak: 1700 + color() * 400, end: 900 + color() * 400 };
      return { time, ending: false, ...(reference && !fixedRoom?{spectralMotion:event.spectralMotion}:{}), notes: event.notes.map(note => {
        if (note.kind==='arpeggio') {
          if (sungAh) return {...note,time,sungAh,layered,recorded,airSeed:event.seed,dotted,
            ...(closer && note.legato ? {voiceFocus:true} : {})};
          if (spectralSawVoice) return {...note,time,cathedral:true,airSeed:event.seed,dotted};
          if (!note.organ) return cathedral ? {...note,time,cathedral:true} : {...note,time};
          // Share the existing organ registration and effects. Only shorten
          // the key action so the line speaks within a half-beat.
          const attack=arpeggioAttack(note);
          const decay=note.duration*(note.legato ? .42 : .55);
          // Match the two solo parts over the same 14-bar statement.
          note={kind:'organ',freq:note.freq,duration:note.duration,volume:note.volume*10**(-2.2/20),
            envelope:{shape:'organ-layer',attack,hold:note.duration-attack-decay,decay},
            production:{organProfile:0,roomSend:.29,panStart:note.pan,panEnd:note.pan}};
        }
        if (singing && note.kind==='vowel') return {...note,time,noiseSeed:event.seed};
        if(version>=40||reference)note={...note,motion:event.spectralMotion};
        if(version>=39&&(note.kind==='voice-damp'||note.dub))return {...note,time};
        if (note.kind === "kick" || note.kind === "hat" || note.kind === "snare" || note.kind === "ride" || (note.kind === "kit-stop" || note.kind === "kit-level")) return {...note,time,hatShade,hatResidue,noiseSeed:event.seed,deepKick,forwardKick,foregroundKit,mutedKick,quietHats,snarePickup,kitDub:version>=39,kitPolish:version>=34,kitGroove:version>=32,kit808:version>=30,kitDelay:version>=28,kitBeat:60/(note.bpm??window.OpenModular.STEADY_KIT_BPM??90)};
        if (note.kind === "granular") return { kind: "granular", time, duration: note.duration,
          grains: window.OpenModular.granularPlan(event.seed, note.sources.length),
          sources: note.sources.map(source => planEvent({ seed: source.seed, notes: [source.note] }, 0, 23).notes[0]) };
        const planned = note.kind === "bell"
          ? planBell(note.freq, time, note.duration, note.volume, note.instability, note.tension, random, spatial,
              version === 12 ? 55 : MELODY_FLOOR_HZ)
          : { kind: note.kind, freq: note.freq, time, duration: note.duration, volume: note.volume,
              detune: (random() - 0.5) * 8, pan: choosePan(spatial) };
        if (note.kind === "organ") {
          if (singing && note.vowel) Object.assign(planned,{vowel:note.vowel,noiseSeed:event.seed});
          Object.assign(planned, { phaseRate: 0.008 + random() * 0.006, organHarmonics, organFilter });
          if (version >= 11) planned.organFX = {
            flangeRate: 1 / (180 + effects() * 120), flangeDirection: effects() < 0.5 ? -1 : 1,
            filterRate: 1 / (100 + effects() * 80), filterDirection: effects() < 0.5 ? -1 : 1,
            noiseSeed: Math.floor(effects() * 4294967296)
          };
        }
        if (version >= 22 && note.kind === "organ") {
          planned.organFX.restrained = true;
          const identity = mulberry32((note.production.organProfile ^ 0x4F524750) >>> 0);
          planned.organHarmonics = organHarmonics.map((level, i) => i ? level * (0.92 + identity() * 0.16) : level);
        }
        if (note.envelope) planned.envelope = { ...note.envelope };
        if (version >= 18 && note.fmEnvelope) planned.fmEnvelope = note.fmEnvelope.map(p => ({ ...p }));
        if (version >= 18 && note.production?.roomSend !== undefined) planned.roomSend = note.production.roomSend;
        if (version >= 15 && note.kind === "bell" && note.envelope) planned.conductorEnvelope = true;
        // Follow each fundamental: remove rumble, while keeping even E0
        // within about half a dB of its dry level at this stage.
        if (version >= 12) planned.highpassHz = Math.max(12, Math.min(55, note.freq * 0.3));
        // Version-1 scores have no production plan and retain their original sound.
        if (note.production) {
          const { brightness, panStart, panEnd } = note.production;
          planned.panStart = panStart;
          planned.pan = panEnd;
          if (note.kind === "bell") {
            planned.filterCutoff = Math.min(note.freq * (version >= 10 ? 2.1 + 3 * brightness :
              version >= 9 ? 1.8 + 2.4 * brightness : 2.2 + 3.3 * brightness), 6000);
            const clearBell = version >= 16 && note.production.clearBell === true;
            if (clearBell) planned.filterCutoff = Math.min(note.freq * 6, 6000);
            for (const voice of planned.voices) {
              const variation = (voice.modIndex - 1 - note.tension * 2) / 3;
              voice.modIndex = version >= 10 ? 0.5 + 2.2 * brightness + 0.25 * variation :
                version >= 9 ? 0.25 + 1.2 * brightness + 0.15 * variation : 0.7 + 3.3 * brightness + 0.35 * variation;
              if (version >= 9) {
                if (harmonicBell || clearBell) voice.modRatio = Math.round(voice.modRatio);
                if (clearBell) voice.modIndex = 0.9 + 0.15 * variation;
                voice.frequency = note.freq + (voice.frequency - note.freq) * (version >= 10 ? 0.65 : 0.35);
              }
            }
            if (version >= 17 && Number.isInteger(note.production.bellProfile)) {
              const profile = window.OpenModular.BELL_PROFILES[gentleBell ? 0 : note.production.bellProfile];
              const variation = mulberry32((event.seed ^ 0x42454C4C) >>> 0);
              const shade = 0.96 + variation() * 0.08;
              planned.filterCutoff = Math.min(6000, note.freq * profile.cutoff * (clearBell ? 1.2 : 1));
              planned.voices = [profile.balance, 1 - profile.balance].map((amp, i) => ({
                amp, modRatio: profile.ratio,
                modIndex: profile.index * shade * (clearBell ? 0.85 : 1) * (0.95 + brightness * 0.1),
                frequency: note.freq * 2 ** ((i ? 1 : -1) * profile.spread * (0.96 + variation() * 0.08) / 1200)
              }));
              planned.totalAmp = 1;
            }
            if (version >= 25 && note.production.strikeColor !== undefined) {
              const color = note.production.strikeColor;
              planned.filterCutoff = Math.min(6000, planned.filterCutoff * (1 + color * 1.2));
              for (const voice of planned.voices) voice.modIndex *= 0.92 + color * 0.85;
            }
            if (version >= 38) Object.assign(planned, window.OpenModular.openBellTimbre(event.seed, note));
            if (softBell) { planned.filterCutoff *= .9; planned.filterQ = -3.1; }
            if (warmBell) {
              planned.filterCutoff = Math.min(planned.filterCutoff, 1400);
              for (const voice of planned.voices) voice.modIndex = Math.min(voice.modIndex, .9);
            }
            if (gentleBell) {
              // Enforce the same restrained harmonic sound in live playback,
              // imported scores and export, regardless of historical FM fields.
              planned.filterCutoff = Math.min(note.freq * 3, 1050);
              planned.fmEnvelope = window.OpenModular.gentleBellFM(note.duration);
              for (const voice of planned.voices) { voice.modRatio = 2; voice.modIndex = .45; }
            }
          }
        }
        if (note.kind === 'organ' && organBloom > 0) {
          planned.organHarmonics[1] *= 1 + .18 * organBloom;
          planned.organFoundation = event.organFoundation && note.freq / 2 >= 82 ? .12 * organBloom : 0;
          planned.panStart = Math.max(-.85, Math.min(.85, planned.panStart * (1 + .35 * organBloom)));
          planned.pan = Math.max(-.85, Math.min(.85, planned.pan * (1 + .35 * organBloom)));
          for (const key of ['start','peak','end']) planned.organFilter[key] *= 1 + .05 * organBloom;
        }
        if (note.kind === 'bell' && bellSwell) planned.bellSwell = bellSwell;
        return planned;
      }) };
    }
    function scorePerformance(input) {
      const score = window.OpenModular.validateScore(input);
      const groups = score.events.map(event => planEvent(event, event.time, score.version));
      const breath = window.OpenAir?.arrangeShort?.(groups, score);
      groups.at(-1).ending = true;
      const lastEnd = Math.max(...groups.flatMap(g => g.notes.map(n => n.time + soundingDuration(n))));
      const roomSeconds = window.OpenModular.roomSeconds(score.version);
      return { modular: true, version: score.version, drumMix: score.drumMix, highpass: score.version >= 12,
        roomSeconds, roomProfile: window.OpenModular.roomProfile(score.version),
        seed: score.seed, tone: score.tone, density: 0.12,
        groups, breath, continuation: null, sampleRate: 44100,
        minimumExportDuration: lastEnd + 2,
        exportDuration: lastEnd + roomSeconds + 0.465,
        filename: `open-air-${seedHex(score.seed)}-${Date.now()}.wav` };
    }
    async function start(seed, version = window.OpenModular.VERSION, drumMix) {
      if (disposed) throw Error("Reload this window to play.");
      ensureAudioContext();
      const request = ++startRequest, ctx = audioContext;
      if (ctx.state === "suspended") await ctx.resume();
      if (request !== startRequest || ctx !== audioContext) return false;
      if (ctx.state !== "running") throw Error("Audio could not start. Press Play to try again.");
      stopAllManual(true);
      sessionSnapshot = null;
      buildMixBus(seed, window.OpenModular.roomSeconds(version), window.OpenModular.roomProfile(version), version >= 12, false, version >= 34 ? 180 : 40, version, drumMix);
      currentVersion = version;
      automateMix(bus.masterGain, bus.reverbSend, bus.origin, 0.12);
      isPlaying = true;
      if (bridgeAudioEl) bridgeAudioEl.play().catch(() => {});
      return true;
    }
    function fade(param, target, now) {
      if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
      else {
        const level = param.value;
        param.cancelScheduledValues(now);
        param.setValueAtTime(level, now);
      }
      param.linearRampToValueAtTime(target, now + 0.02);
    }
    // Monitor the room or quintet. Route held, queued and future notes
    // through the same gains, including organ air and the whole drum delay.
    function setMix(rows) {
      if (!bus || (!isPlaying && !isEndingNaturally)) return;
      if (sessionSnapshot && !bus.instrumentChannels) return;
      const now = audioContext.currentTime;
      const channels = bus.channels ??= new Map();
      const solo = rows.some(row => row.mode === 'solo');
      const drums = spatialStates.get(audioContext).drums;
      if (drums) {
        const audible = rows.some(row => row.kind === 'drums' && row.audible);
        if (audible !== drums.audible) fade(drums.gate.gain, audible ? 1 : 0, now);
        drums.audible = audible;
      }
      for (const row of rows) {
        if (channels.has(row.id)) continue;
        const sendTo = destination => {
          const node = trackNode(audioContext, audioContext.createGain());
          node.gain.value = row.audible ? 1 : 0;
          node.connect(destination);
          return node;
        };
        channels.set(row.id, {dry: sendTo(bus.masterInput), wet: sendTo(bus.reverbSend),
          audible: row.audible, until: 0});
      }
      for (const [id, channel] of channels) {
        const row = rows.find(r => r.id === id);
        // Previously dispatched sounds of a departing player may ring out.
        if (!row && now >= channel.until) {
          for (const node of [channel.dry, channel.wet]) {
            node.disconnect();
            activeNodes.delete(node);
          }
          channels.delete(id);
          continue;
        }
        const audible = row ? row.audible : channel.audible && !solo;
        if (channel.audible === audible) continue;
        channel.audible = audible;
        fade(channel.dry.gain, audible ? 1 : 0, now);
        fade(channel.wet.gain, audible ? 1 : 0, now);
      }
      // Keep the original shared room. When only drums (or nothing) are
      // selected, also silence the remaining pitched reverb.
      const roomOn = rows.some(row => row.audible && row.kind !== 'drums');
      if (roomOn !== (bus.roomOn ?? true)) {
        fade(bus.reverbReturn.gain, roomOn ? REVERB_RETURN_LEVEL : 0, now);
        bus.roomOn = roomOn;
      }
    }
    function renderLive(ctx, output, event, group, at) {
      if (!output.channels) return renderGroup(ctx, output.masterInput, output.reverbSend, group, at);
      const note = group.notes[0];
      const channel = output.channels.get(note.kind === 'bass' ? 'bass' : event.performer);
      if (!channel) return;
      const tail = note.kind === 'hat' ? 8 * 0.75 * note.kitBeat : 0;
      channel.until = Math.max(channel.until, at + soundingDuration(note) + tail + VOICE_SETTLE_SECONDS);
      renderGroup(ctx, channel.dry, channel.wet, group, at);
    }
    const api = Object.freeze({
      start,
      setMix,
      stop() { stopAllManual(false); },
      state() { return { playing: isPlaying || isEndingNaturally, running: audioContext?.state === "running" }; },
      scheduleBatch(events) {
        if (!isPlaying || !bus || audioContext?.state !== "running" || !events.length) return false;
        const request = startRequest, ctx = audioContext, output = bus;
        const groups = events.map(event => planEvent(event, 0));
        const schedule = () => {
          if (request !== startRequest || !isPlaying || ctx !== audioContext || output !== bus || ctx.state !== "running") return false;
          const now = window.OpenModular.clock(), origin = ctx.currentTime;
          if (events.some(e => e.at - now < 0.03 || e.at - now > 5)) return false;
          groups.forEach((group, i) => renderLive(ctx, output, events[i], group, origin + events[i].at - now));
          return true;
        };
        return hasGranular(groups) ? prepareGranular(groups).then(schedule) : schedule();
      },
      schedule(event) {
        if (event.notes.some(n => n.kind === "granular")) return api.scheduleBatch([event]);
        if (!isPlaying || !bus || audioContext?.state !== "running") return false;
        const remaining = event.at - window.OpenModular.clock();
        // Never replay a backlog or shift other voices to catch this one up.
        if (remaining < 0.03 || remaining > 5) return false;
        const origin = audioContext.currentTime + remaining;
        renderLive(audioContext, bus, event, planEvent(event, 0), origin);
        return true;
      },
      async replay(input, mix) {
        const performance = scorePerformance(input);
        if (!await start(performance.seed, performance.version, performance.drumMix)) return false;
        const request = startRequest, granular = hasGranular(performance.groups);
        if (granular) {
          await prepareGranular(performance.groups);
          if (request !== startRequest || disposed || !isPlaying) return false;
        }
        sessionSnapshot = performance;
        if (performance.breath) {
          const dry = trackNode(audioContext,audioContext.createGain());
          dry.connect(bus.masterInput);
          shortBreath(dry,bus.origin,performance.breath);
          bus.masterInput = dry;
        }
        if (mix) {
          bus.instrumentChannels = bus.channels = new Map();
          setMix(mix);
        }
        liveCursor = 0;
        liveTimeShift = 0;
        liveNextGroup = nextLiveGroup();
        sessionStartTime = granular ? Math.max(bus.origin, audioContext.currentTime + 0.05) : bus.origin;
        timerInterval = setInterval(scheduler, SCHEDULER_INTERVAL_MS);
        scheduler();
        return true;
      },
      async previewVoice(input, bank) {
        // Use the take's own timing, note seeds, releases and dotted echoes.
        // Leave the room send disconnected, as for a solo Voice stem.
        const notes = scorePerformance(input).groups.flatMap(group => group.notes)
          .filter(note => note.recorded && note.kind === 'arpeggio' && note.volume > 0);
        if (!notes.length) throw Error("Choose a take with a recorded Voice part.");
        const start = notes[0].time;
        const phrase = notes.slice(0, input.version === 79 ? 4 : 3).filter(note => note.time - start <= 3.25);
        const seconds = Math.max(...phrase.map(n => n.time - start + soundingDuration(n) + 90 / n.bpm));
        const ctx = new OfflineAudioContext(2, Math.ceil(seconds * 44100), 44100);
        const unusedRoom = ctx.createGain();
        for (const note of phrase)
          scheduleSungAh(ctx, ctx.destination, unusedRoom, note, note.time - start, bank);
        const audio = await ctx.startRendering();
        // Audition at a comfortable level. The ensemble still uses the score's gains.
        const channels = [audio.getChannelData(0), audio.getChannelData(1)];
        let peak = 0;
        for (const data of channels) for (const sample of data) peak = Math.max(peak, Math.abs(sample));
        if (!(peak > 0)) throw Error("Could not render the Voice preview.");
        for (const data of channels) for (let i = 0; i < data.length; i++) data[i] *= .4 / peak;
        return stereo24(audio);
      },
      async printPart(input, part, progress) {
        if (isExporting) throw Error("A WAV is already rendering in this window.");
        if (![...instrumentNames, 'room', 'mix'].includes(part)) throw Error("Unknown part.");
        const performance = scorePerformance(input);
        if (![79, 80].includes(performance.version)) throw Error("Choose a recorded ah score.");
        isExporting = true;
        try { return await renderWavSession({ ...performance, part, progress }); }
        finally { isExporting = false; }
      },
      async export(input) {
        if (isExporting) throw Error("A WAV is already rendering in this window.");
        const performance = scorePerformance(input);
        isExporting = true;
        try {
          if (hasGranular(performance.groups)) await prepareGranular(performance.groups);
          if (!disposed) await renderWavSession(performance);
        }
        finally { isExporting = false; }
      }
    });
    window.OpenModularAudio = api;
    removeListeners.push(() => { if (window.OpenModularAudio === api) delete window.OpenModularAudio; });
  }

  // =========================
  // INIT & LISTENERS
  // =========================
  function initialize() {
    // player.js only ever runs on player.html (see the <script src="player.js">
    // tag there). Launcher routing/mobile-detection lives in index.html's own
    // inline script.
    if (!isPlayerPage()) return;

    listen($("playNow"), "click", startFromUI);
    listen($("replayLast"), "click", replayLastPerformance);
    listen($("stop"), "click", () => stopAllManual(false));
    listen($("replayRun"), "click", replayFromUI);
    listen($("copyReplay"), "click", copyReplayLink);
    listen($("exportWav"), "click", renderWavExport);
    listen($("replayInput"), "keydown", (event) => {
      if (event.key !== "Enter" || event.isComposing || event.repeat) return;
      event.preventDefault();
      replayFromUI();
    });

    applyControls(loadState());
    initializeToneDial();

    listen($("tone"), "input", toneChanged);
    listen($("songDuration"), "change", () => saveState(readControls()));

    // Keep the desktop shortcuts alongside the optional Revisit controls.
    // Live recording remains keyboard-only.
    listen(document, "keydown", (e) => {
      if (e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return;
      const k = (e.key || "").toLowerCase();
      if (!e.shiftKey || (k !== "r" && k !== "e")) return;
      e.preventDefault();
      if (k === "r") toggleRecording();
      else renderWavExport();
    });

    listen(document, "visibilitychange", handleVisibilityChange);
    listen(window, "pagehide", handleVisibilityChange, { capture: true });
    listen(window, "blur", handleVisibilityChange, { capture: true });
    if (document.addEventListener) listen(document, "freeze", handleVisibilityChange, { capture: true });

    listen(window, "pageshow", (e) => {
      if (isMobileDevice() && e.persisted) {
        closeCtxAfterStop = true;
        stopAllManual(true, "Reset (restore)");
        closeCtxAfterStop = false;
      }
    }, { capture: true });

    setButtonState("stopped");
    updateReplayControls();
    loadReplayLink();
  }
  function initializePage() { initializeModularAudio(); initialize(); }
  if (document.readyState === "loading") listen(document, "DOMContentLoaded", initializePage, { once: true });
  else initializePage();

})();
// --- END OF SCRIPT ---


