/* Open Five desktop interface. Sound starts only from an explicit click. */
(() => {
  "use strict";
  function initialize() {
    const $ = id => document.getElementById(id);
    const audio = window.OpenModularAudio;
    const { clock, validateScore, validTone, DRUM_MIX } = window.OpenModular;
    const arpeggios = {
      "cathedral": { name: "Cathedral saw", version: 73, longVersion: 74 },
      "cathedral-ah": { name: "Vocal ah", version: 75, longVersion: 76 },
      "layered-ah": { name: "Layered ah", version: 77, longVersion: 78 },
      "arpeggio": { name: "Soft saw", version: 69 },
      "organ-arp": { name: "Organ", version: 69 }
    };
    const drummer = new URLSearchParams(location.search).get('role') === 'drummer';
    if(drummer){
      document.title='Open Five — Drummer';
      document.querySelector('.modular-subtitle').hidden=false;
      document.querySelector('.modular-intro').textContent='Kick, hi-hats and snare. One pulse, with space between entries.';
      $('drummerControls').hidden=false;
      $('modularPlay').hidden=true;
      document.querySelector('.modular-settings').hidden=true;
      document.querySelector('.modular-setting-help').hidden=true;
      $('windowStatus').textContent='Press Play in a melodic player. The drummer enters intermittently.';
    }
    const roomParam = new URLSearchParams(location.search).get("room") || "open";
    const room = /^[a-zA-Z0-9_-]{1,40}$/.test(roomParam) ? roomParam : "open";
    const openPage = new URL("index.html", location.href);
    openPage.searchParams.set("room", room);
    $("openPage").href = openPage.href;
    const mobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
      (navigator.maxTouchPoints > 0 && /Macintosh/i.test(navigator.userAgent));
    let worker, id, ready = false, joined = false, joining = false, replaying = false;
    let disposed = false, revision = 0, lastReply = clock(), exporting = false, startingAudio = false;
    let ensemble = { members: [], notes: 0, audioHost: null }, loadedScore = null, requestId = 0;
    const pending = new Map();
    const listeners = [];
    const urls = new Map();
    function listen(target, type, fn) {
      target.addEventListener(type, fn);
      listeners.push(() => target.removeEventListener(type, fn));
    }
    const message = text => { $("windowStatus").textContent = text; };
    const mixRows = new Map();
    function updateMix() {
      const channels = ensemble.mix || [];
      $("liveMix").hidden = !ready || replaying || !channels.length;
      if ($("liveMix").hidden) return;
      const container = $("mixRows");
      // Keep each button mounted across status updates for keyboard focus.
      for (const [key, row] of mixRows) {
        if (channels.some(channel => channel.id === key)) continue;
        row.remove();
        mixRows.delete(key);
      }
      for (const [index, channel] of channels.entries()) {
        const {id: key, name, mode, audible, kind, frequency, level} = channel;
        let row = mixRows.get(key);
        if (!row) {
          row = $("mixRow").content.firstElementChild.cloneNode(true);
          row.dataset.channel = key;
          row.querySelector(".mix-name").textContent = name + (key === id ? " · Here" : "");
          for (const button of row.querySelectorAll("button")) {
            button.setAttribute("aria-label", button.textContent + " " + name);
          }
          mixRows.set(key, row);
          container.insertBefore(row, container.children[index] || null);
        }
        const part = kind === "arpeggio" ? arpeggios[ensemble.arrangement]?.name :
          kind === "vowel" ? "Voice" : kind === "organ" ? "Organ" : kind === "bell" ? "Bell" : "";
        const drumStatus = ensemble.audioHost && !ensemble.members.find(m => m.id === key)?.playing ? "Waiting · " : "";
        const detail = kind === "drums" ? drumStatus + "Level " + Math.round(level * 100) + "%" :
          frequency ? (part ? part + " · " : "") + frequency.toFixed(1) + " Hz" :
          ensemble.audioHost ? "Resting" : key === "bass" ? "Automatic" : "Ready";
        const suppressed = !audible && !mode;
        row.classList.toggle("mix-quiet", !audible);
        row.setAttribute("aria-label", name + (key === id ? ", this window" : "") + ", " + detail + (suppressed ? ", silenced by solo" : ""));
        row.querySelector(".mix-part").textContent = detail;
        for (const button of row.querySelectorAll("button")) {
          const pressed = mode === button.dataset.action;
          button.setAttribute("aria-pressed", String(pressed));
          button.classList.toggle("filled", pressed);
        }
      }
      $("resetMix").disabled = !channels.some(channel => channel.mode);
    }
    function update() {
      const busy = joined || joining || replaying || Boolean(ensemble.audioHost);
      $("modularPlay").disabled = !ready || busy;
      $("modularStop").disabled = !busy;
      $("modularPlay").setAttribute("aria-pressed", String(joined || joining));
      $("modularPlay").classList.toggle("filled", joined || joining);
      $("modularTone").disabled = busy || ensemble.members.length > 0;
      $("modularLength").disabled = busy;
      $("arrangement").disabled = busy;
      if (ensemble.audioHost && ensemble.arrangement) $("arrangement").value = ensemble.arrangement;
      $("addWindow").disabled = !ready;
      $("addDrummer").disabled = !ready || drummer || ensemble.drummerAvailable || ensemble.members.some(m=>m.role==='Drummer');
      $("saveScore").disabled = !ready || !ensemble.notes;
      $("exportEnsemble").disabled = !ready || !ensemble.notes || exporting;
      $("replayScore").disabled = !loadedScore || busy;
      $("exportScore").disabled = !loadedScore || exporting;
      $("saveLoadedScore").disabled = !loadedScore;
      updateMix();
      const count = ensemble.members.filter(m=>m.role!=='Drummer').length;
      const hasDrummer=ensemble.members.some(m=>m.role==='Drummer');
      $("ensembleStatus").textContent = ready
        ? count ? `${count} ${count === 1 ? "player" : "players"}${hasDrummer ? " + drummer" : ""} · ${ensemble.tone} Hz` : "Ready to play."
        : "Ensemble connection unavailable.";
      const me = ensemble.members.find(member => member.id === id);
      if (me) $("modularLength").value = me.length;
      const part = ensemble.mix?.find(channel => channel.id === id);
      if (joined && me) message(me.role==='Drummer' ? (me.playing ? `Drumming · ${me.bpm} BPM` : "Listening. Waiting for the next drum passage.") : me.ending ? "Your final note is ringing out." : !part?.kind
        ? "Resting. This window will take its turn." :
        ensemble.texture === "granular" ? "Fragments of the recent bell melody." :
        `${part.kind === 'vowel' ? 'Wordless voice' : part.kind === 'organ' ? 'Organ voice' : 'Lead bell'}${ensemble.formSection ? ` · ${ensemble.formSection}` : ""} · ${ensemble.texture === "phrases" ? "Bell phrases" : `${ensemble.blockDuration} s chord`} · ${ensemble.harmony}${ensemble.tempo ? ` · ${ensemble.tempo} BPM` : ""} · ${part.frequency.toFixed(1)} Hz`);
      $("audioHostStatus").textContent = ensemble.audioHost === id
        ? "This window plays the whole ensemble. Keep it open."
        : ensemble.audioHost ? "Sound plays from the window where you pressed Play." : "One Play starts all open players in this room.";
    }
    function post(data) { if (worker && !disposed) worker.port.postMessage(data); }
    function configure(join = false) { post({ type: "configure", length: $("modularLength").value, available: !replaying, role: drummer ? "drummer" : "melodic", level: Number($("drummerLevel").value)/100, join }); }
    function stop(text = "Stopped.") {
      revision++;
      if (joined || joining || ensemble.audioHost === id) post({ type: "leave", reason: text });
      joined = joining = replaying = startingAudio = false;
      audio?.stop();
      if (ready) configure();
      message(text);
      update();
    }
    function fail(text) {
      stop(text);
      ready = false;
      for (const { reject, timer } of pending.values()) { clearTimeout(timer); reject(Error(text)); }
      pending.clear();
      update();
    }
    function requestScore(type = "score") {
      return new Promise((resolve, reject) => {
        const request = ++requestId;
        const timer = setTimeout(() => { pending.delete(request); reject(Error("The ensemble did not respond. Try again.")); }, 5000);
        pending.set(request, { resolve, reject, timer });
        post({ type, request });
      });
    }
    async function generatePerformance() {
      const recipe = await requestScore("performance");
      if (!recipe?.players?.length) throw Error("Start at least one player first.");
      const planner = new Worker("modular-export-worker.js?v=five-96");
      try {
        return await new Promise((resolve, reject) => {
          planner.onmessage = ({ data }) => {
            if (data.error) reject(Error(data.error));
            else {
              try { loadedScore = validateScore(data.score); $("loadedScoreStatus").textContent = "Generated full performance. Replay or export it again below."; update(); resolve(loadedScore); }
              catch (error) { reject(error); }
            }
          };
          planner.onerror = () => reject(Error("Performance generation failed."));
          planner.postMessage(recipe);
        });
      } finally { planner.terminate(); }
    }
    function downloadScore(score) {
      const url = URL.createObjectURL(new Blob([JSON.stringify(score)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `open-five-${score.seed.toString(16).padStart(8, "0")}-${Date.now()}.json`;
      document.body.append(a);
      a.click();
      a.remove();
      urls.set(url, setTimeout(() => { URL.revokeObjectURL(url); urls.delete(url); }, 60000));
    }
    async function exportWav(getScore) {
      if (exporting) return;
      exporting = true;
      update();
      $("replayStatus").textContent = "Preparing ensemble WAV…";
      try { await audio.export(await getScore()); }
      catch (error) { $("replayStatus").textContent = `WAV export failed. ${error.message}`; }
      finally { exporting = false; if (!disposed) update(); }
    }
    listen($("modularPlay"), "click", async () => {
      if (!ready || joined || joining || replaying || ensemble.audioHost) return;
      const tone = Number($("modularTone").value);
      if (!validTone(tone)) { message("Choose a root from 110 to 200 Hz in 1 Hz steps."); return; }
      const request = ++revision;
      joining = true;
      startingAudio = true;
      message("Starting the ensemble…");
      update();
      try {
        const seed = crypto.getRandomValues(new Uint32Array(1))[0];
        const arrangement = $("arrangement").value;
        const part = arpeggios[arrangement];
        const version = ($("modularLength").value==="long" ? part?.longVersion : undefined) ?? part?.version ?? 68;
        if (!await audio.start(seed, version, DRUM_MIX) || request !== revision) return;
        configure();
        post({ type: "play", tone, seed, arrangement });
      } catch (error) { if (request === revision) stop(error.message); }
      finally { if (request === revision) startingAudio = false; }
    });
    listen($("modularStop"), "click", () => { if (!replaying) post({ type: "stop" }); stop(); });
    listen($("mixRows"), "click", event => {
      const button = event.target.closest("button[data-action]");
      if (button) post({ type: "mix", id: button.closest(".mix-row").dataset.channel, action: button.dataset.action });
    });
    listen($("resetMix"), "click", () => post({ type: "mix", action: "reset" }));
    listen($("modularLength"), "change", () => configure());
    function openPlayer(role) {
      const url = new URL("modular.html", location.href);
      url.searchParams.set("room", room);
      if(role==='drummer')url.searchParams.set("role","drummer");
      const popup = window.open(url.href, "_blank", "width=520,height=800,resizable=yes,scrollbars=yes");
      if (popup) { popup.opener = null; $("popupFallback").hidden = true; }
      else {
        $("popupFallback").href = url.href;
        $("popupFallback").hidden = false;
        message("The pop-up was blocked. Use the link below to add a player.");
      }
    }
    listen($("addWindow"), "click", () => openPlayer('melodic'));
    listen($("addDrummer"), "click", () => openPlayer('drummer'));
    listen($("drummerLevel"), "input", () => {
      $('drummerLevelValue').textContent=$('drummerLevel').value+'%';
      post({type:'drummerLevel',level:Number($('drummerLevel').value)/100});
    });
    listen($("saveScore"), "click", async () => {
      try { downloadScore(await requestScore()); $("replayStatus").textContent = "Ensemble score saved."; }
      catch (error) { $("replayStatus").textContent = error.message; }
    });
    listen($("exportEnsemble"), "click", () => exportWav(generatePerformance));
    listen($("saveLoadedScore"), "click", () => { if (loadedScore) downloadScore(loadedScore); });
    listen($("exportScore"), "click", () => exportWav(() => loadedScore));
    listen($("loadScore"), "change", async () => {
      const file = $("loadScore").files[0];
      loadedScore = null;
      update();
      if (!file) return;
      try {
        if (file.size > 4 * 1024 * 1024) throw Error("Choose an Open Five score smaller than 4 MB.");
        const parsed = validateScore(JSON.parse(await file.text()));
        if (file !== $("loadScore").files[0] || disposed) return;
        loadedScore = parsed;
        const tracks = new Set(parsed.events.map(e => e.performer)).size;
        $("loadedScoreStatus").textContent = `${parsed.events.length} events · ${tracks} ${tracks === 1 ? "track" : "tracks"} · ${parsed.tone} Hz. Ready to play.`;
      } catch (error) { $("loadedScoreStatus").textContent = `Could not load score. ${error.message}`; }
      update();
    });
    listen($("replayScore"), "click", async () => {
      if (!loadedScore || joined || joining || replaying) return;
      const request = ++revision;
      replaying = true;
      configure();
      startingAudio = true;
      update();
      try {
        if (await audio.replay(loadedScore) && request === revision) message("Playing the loaded ensemble in this window.");
      } catch (error) { if (request === revision) stop(error.message); }
      finally { if (request === revision) startingAudio = false; }
    });
    function connect() {
      if (worker) { worker.port.postMessage({ type: "disconnect" }); worker.port.close(); }
      ready = false;
      worker = new SharedWorker(new URL("modular-worker.js?v=five-96", location.href), { name: `open-five-96-${room}` });
      worker.onerror = () => fail("Open Five could not connect. Reload this page to try again.");
      worker.port.onmessageerror = () => fail("The ensemble connection failed. Reload to try again.");
      worker.port.onmessage = ({ data }) => {
        if (disposed) return;
        lastReply = clock();
        switch (data.type) {
          case "ready":
            id = data.id;
            if (["short", "long"].includes(data.length)) $("modularLength").value = data.length;
            ready = true; configure(true); update(); break;
          case "state": {
            const lostHost = ensemble.audioHost && !data.audioHost && (joined || joining);
            ensemble = data;
            if (data.audioHost === id && !replaying) audio.setMix(data.mix);
            if (lostHost && !replaying) {
              revision++;
              joined = joining = startingAudio = false;
              audio.stop();
              message("The audio window stopped. Press Play to start again.");
            }
            if (data.members.length && !replaying) $("modularTone").value = data.tone;
            if (joined && !data.members.some(m => m.id === id)) joined = false;
            update();
            break;
          }
          case "groupStarted":
            joining = false;
            joined = data.members.some(m => m.id === id);
            ensemble = { ...ensemble, ...data };
            $("modularTone").value = data.tone;
            update();
            break;
          case "events": {
            if (ensemble.audioHost !== id) break;
            const request = revision;
            (async () => {
              try {
                const scheduled = await audio.scheduleBatch(data.events);
                if (!scheduled && request === revision)
                  stop(audio.state().running ? "This window fell behind. Press Play to restart." : "Audio paused. Press Play to restart.");
              } catch (error) { if (request === revision) stop(`Playback stopped. ${error.message}`); }
            })();
            break;
          }
          case "groupStopped":
            revision++;
            joined = joining = startingAudio = false;
            ensemble.audioHost = null;
            if (!replaying) { audio.stop(); message(data.reason); }
            update();
            break;
          case "left":
            if (joined || joining) { joined = joining = false; message(data.reason); update(); }
            break;
          case "recipe": {
            const request = pending.get(data.request);
            if (request) { clearTimeout(request.timer); pending.delete(data.request); request.resolve(data.recipe); }
            break;
          }
          case "score": {
            const request = pending.get(data.request);
            if (!request) break;
            clearTimeout(request.timer);
            pending.delete(data.request);
            try { request.resolve(validateScore(data.score)); }
            catch { request.reject(Error("No notes have played yet. Wait for the first bell.")); }
            break;
          }
          case "drummerUnavailable": ready=false;stop("A drummer window is already open in this room. Use that window’s level control.");break;
          case "error": stop(data.message); break;
        }
      };
      worker.port.start();
      lastReply = clock();
    }
    const supported = audio && "SharedWorker" in window && !mobile && /^https?:$/.test(location.protocol);
    if (supported) {
      try { connect(); } catch { fail("Open Five needs a desktop browser with shared-worker support."); }
    } else {
      $("loadScore").disabled = mobile || !audio;
      message("Open Five needs a supported desktop browser and an HTTP(S) page.");
      update();
    }
    const heartbeat = setInterval(() => {
      if (disposed) return;
      if (ready) post({ type: "ping" });
      if (worker && ready && clock() - lastReply > 10) {
        fail("Connection paused. Reconnecting…");
        try { connect(); } catch { message("Reload this window to reconnect."); }
      }
      if (!startingAudio && (ensemble.audioHost === id || replaying) && !audio.state().running) stop("Audio paused. Press Play to restart.");
      if (!startingAudio && replaying && !audio.state().playing) { replaying = false; configure(); message("Loaded score finished."); update(); }
    }, 1000);
    function dispose() {
      if (disposed) return;
      revision++;
      post({ type: "disconnect" });
      joined = joining = replaying = startingAudio = false;
      audio?.stop();
      disposed = true;
      clearInterval(heartbeat);
      worker?.port.close();
      for (const { reject, timer } of pending.values()) { clearTimeout(timer); reject(Error("Window closed.")); }
      pending.clear();
      for (const [url, timer] of urls) { clearTimeout(timer); URL.revokeObjectURL(url); }
      urls.clear();
      listeners.splice(0).forEach(remove => remove());
      window.__OPEN_PLAYER_KILL__?.();
    }
    listen(window, "pagehide", dispose);
    // A back/forward-cache return must create a fresh port and audio context.
    window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize, { once: true });
  else initialize();
})();
