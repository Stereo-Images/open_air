/* One audio clock in the Bell window. Pop-outs are remote controls for that
 * same score, never additional sources or independent draws of the music. */
document.addEventListener('DOMContentLoaded', function initializeQuintet() {
  'use strict';
  const $ = id => document.getElementById(id);
  if (!$('quintet')) return; // Named-room launcher.
  const engine = window.OpenModularAudio;
  const roles = ['bell', 'organ', 'bass', 'voice', 'drums'];
  const title = name => name[0].toUpperCase() + name.slice(1);
  const controls = new Map(), windows = new Map(), modes = new Map();
  const play = $('listen'), again = $('again'), only = $('only');
  const feedback = $('feedback'), output = $('output');
  const settings = document.querySelectorAll('[data-character], [data-duration]');
  let take, playing = false, starting = false, played = false, busy = false, generation = 0;
  let lastUrl, lastCopy;
  const defaultVoice = 'Default voice · Aaron Koppel';
  let voiceCandidate, voiceUrl, previewTake;
  let samples = [], selected = [], applied = [];
  let customVoice = false, voiceBusy = false, voiceRevision = 0;
  let voiceMessage = defaultVoice;
  let personalDownload = false;

  function voicePanels() {
    return [controls.get('voice'), windows.get('voice')]
      .filter(panel => panel?.voice && !panel.window?.closed).map(panel => panel.voice);
  }

  function voiceLocked() {
    return !take || playing || starting || busy || voiceBusy;
  }

  function pausePreviews(except) {
    for (const { preview } of voicePanels()) if (preview !== except) preview.pause();
  }

  function clearPreview() {
    for (const { preview } of voicePanels()) {
      if (!preview.hasAttribute('src')) continue;
      preview.pause();
      preview.removeAttribute('src');
      preview.load();
    }
    if (voiceUrl) URL.revokeObjectURL(voiceUrl);
    voiceUrl = voiceCandidate = previewTake = null;
  }

  function refreshVoice() {
    const locked = voiceLocked();
    if (locked) pausePreviews();
    for (const v of voicePanels()) {
      showSamples(v, locked);
      v.focusLabel.hidden = take?.duration !== 'short';
      v.focus.disabled = locked || v.focusLabel.hidden;
      v.focus.checked = window.OpenAirVoiceSource.focused;
      v.upload.disabled = locked;
      v.upload.textContent = samples.length ? 'Add recordings' : 'Upload voice';
      v.use.disabled = locked || !voiceCandidate;
      v.reset.disabled = playing || starting || busy || (!voiceBusy && !samples.length);
      v.status.textContent = voiceMessage + (playing || starting ? ' Stop playback to change the voice.' : '');
      if (voiceUrl && v.preview.getAttribute('src') !== voiceUrl) v.preview.src = voiceUrl;
      v.caption.textContent = voiceUrl ? 'Preview · ' + previewTake + ' · ' + selected.length + (selected.length === 1 ? ' recording' : ' recordings') : '';
      v.caption.hidden = v.preview.hidden = !voiceUrl || locked;
      if (v.notice) v.notice.hidden = !customVoice;
    }
    $('voiceNotice').hidden = !customVoice;
  }

  function restoreVoice() {
    ++voiceRevision;
    voiceBusy = customVoice = false;
    samples = selected = applied = [];
    window.OpenAirVoiceSource.reset();
    clearPreview();
    if (personalDownload) clearDownload();
    voiceMessage = 'Default voice restored · Aaron Koppel';
  }

  function showSamples(v, locked) {
    // Keep the actual controls and keyboard focus between transport updates.
    if (v.entries !== samples) {
      v.entries = samples;
      v.list.replaceChildren();
      const doc = v.list.ownerDocument;
      v.rows = samples.map(entry => {
        const row = doc.createElement('div');
        const label = doc.createElement('label'), name = doc.createElement('span');
        const check = doc.createElement('input'), single = doc.createElement('button');
        check.type = 'checkbox';
        name.textContent = entry.name + ' · ' + Math.round(entry.hz) + ' Hz';
        label.append(check, name);
        single.type = 'button';
        single.textContent = 'Only';
        single.setAttribute('aria-label', 'Select only ' + entry.name);
        single.onclick = () => prepareVoice([], [entry]);
        check.onchange = () => {
          const next = selected.filter(s => !OpenAirVoiceUpload.nearby(s, entry));
          if (check.checked) next.push(entry);
          if (next.length) prepareVoice([], next);
          else check.checked = true;
        };
        row.append(label, single);
        v.list.append(row);
        return { entry, single, check };
      });
    }
    for (const { entry, check, single } of v.rows) {
      check.checked = selected.includes(entry);
      check.disabled = locked || (check.checked && selected.length === 1);
      single.disabled = locked || (check.checked && selected.length === 1);
    }
    v.blend.disabled = locked;
    v.blend.hidden = v.help.hidden = v.list.hidden = samples.length < 2;
    v.update.hidden = !samples.length || previewTake === $('which').textContent;
    v.update.disabled = locked;
  }

  async function prepareVoice(files, picks) {
    if (voiceLocked() || (!files.length && !picks)) return;
    const revision = ++voiceRevision;
    voiceBusy = true;
    const additions = [], skipped = [];
    try {
      // Decode sequentially. Only small cycle banks survive between files.
      for (const file of files) {
        voiceMessage = 'Preparing recording ' + (additions.length + skipped.length + 1) + ' of ' + files.length + '…';
        refresh();
        try {
          const entry = await OpenAirVoiceUpload.read(file);
          additions.push({ ...entry, name: file.name });
        } catch (error) {
          skipped.push(file.name + ' · ' + error.message);
        }
        if (revision !== voiceRevision) return;
      }
      if (files.length && !additions.length) throw Error(skipped.join(' '));
      const next = additions.length ? [...samples, ...additions].sort((a, b) => a.hz - b.hz) : samples;
      const choice = picks || OpenAirVoiceUpload.recommend(next);
      const bank = OpenAirVoiceUpload.bankFor(choice);
      voiceMessage = 'Rendering the Voice part…';
      refresh();
      const blob = await engine.previewVoice(take.score, bank);
      if (revision !== voiceRevision) return;
      const url = URL.createObjectURL(blob);
      clearPreview();
      samples = next;
      selected = choice;
      voiceUrl = url;
      previewTake = $('which').textContent;
      const active = selected.length === applied.length && selected.every(s => applied.includes(s));
      voiceCandidate = active ? null : bank;
      voiceMessage = active ? 'My voice is active.' : 'Listen below, then choose Use my voice.' +
        (customVoice ? ' The previous custom voice is still active.' : ' Aaron’s voice is still active.');
      if (skipped.length) voiceMessage += ' Skipped ' + skipped.join(' ');
    } catch (error) {
      if (revision !== voiceRevision) return;
      voiceMessage = 'Could not prepare voice. ' + error.message +
        (customVoice ? ' The previous custom voice remains active.' : ' The default voice remains active.');
    } finally {
      if (revision === voiceRevision) {
        voiceBusy = false;
        refresh();
      }
    }
  }

  function wireVoice(doc, container, panel) {
    const region = doc.createElement('div');
    region.className = 'voice-controls';
    const make = (tag, text, className) => {
      const element = doc.createElement(tag);
      if (text) element.textContent = text;
      if (className) element.className = className;
      region.append(element);
      return element;
    };
    make('strong', 'My voice');
    make('p', 'Choose one or more 3–5 second “ah” recordings. Try low, middle and high notes in your comfortable range. Files stay in this tab.', 'small');
    const focusLabel = make('label', '', 'only');
    const focus = doc.createElement('input');
    focus.type = 'checkbox';
    focusLabel.append(focus, 'Closer voice on held notes');
    focus.onchange = () => {
      if (voiceLocked() || take.duration !== 'short') return;
      pausePreviews();
      window.OpenAirVoiceSource.setFocused(focus.checked);
      if (selected.length) prepareVoice([], selected);
      else refreshVoice();
    };
    const actions = make('div', '', 'voice-actions');
    const button = label => {
      const b = doc.createElement('button');
      b.type = 'button';
      b.textContent = label;
      actions.append(b);
      return b;
    };
    const upload = button('Upload voice'), use = button('Use my voice'), reset = button('Restore default');
    const blend = button('Auto-select'), update = button('Preview this take');
    const help = make('p', 'Check two or more pitches to blend them. Choose Only to try one recording. Auto-select suggests one steady recording per pitch.', 'small');
    const list = make('div', '', 'voice-samples');
    use.className = 'apply-voice';
    const input = make('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = 'audio/*,.m4a,.wav,.mp3,.aac,.flac,.ogg';
    input.hidden = true;
    input.setAttribute('aria-label', 'Voice recording file');
    const status = make('p', '', 'small');
    status.setAttribute('role', 'status');
    const caption = make('p', '', 'small');
    const preview = make('audio');
    preview.controls = true;
    preview.preload = 'metadata';
    preview.setAttribute('aria-label', 'Processed Voice preview');
    preview.addEventListener('play', () => {
      if (voiceLocked()) preview.pause();
      else pausePreviews(preview);
    });
    const notice = panel.window && make('p', $('voiceNotice').textContent, 'small');
    panel.voice = { focusLabel, focus, upload, use, reset, preview, status, caption, notice, list, help, blend, update };
    blend.onclick = () => prepareVoice([], OpenAirVoiceUpload.recommend(samples));
    update.onclick = () => prepareVoice([], selected);
    container.append(region);
    upload.onclick = () => input.click();
    input.onchange = () => {
      const files = Array.from(input.files);
      input.value = '';
      prepareVoice(files);
    };
    use.onclick = () => {
      if (!voiceCandidate || voiceLocked()) return;
      pausePreviews();
      if (personalDownload) clearDownload();
      window.OpenAirVoiceSource.set(voiceCandidate);
      customVoice = true;
      applied = selected;
      voiceCandidate = null;
      voiceMessage = 'My voice is active. Press Play or Replay to hear it with the ensemble.';
      refresh();
    };
    reset.onclick = () => {
      if (playing || starting || busy) return;
      restoreVoice();
      refresh();
    };
  }

  function isOpen(role) {
    return role === 'bell' || (windows.has(role) && !windows.get(role).window.closed);
  }

  function rows() {
    const enabled = role => !only.checked || isOpen(role);
    const solo = roles.some(role => enabled(role) && modes.get(role) === 'solo');
    return roles.map(role => {
      const mode = modes.get(role);
      return { id: role, kind: role, mode, audible: enabled(role) && (solo ? mode === 'solo' : mode !== 'mute') };
    });
  }

  function refresh() {
    const mix = rows();
    if (playing) engine.setMix(mix);
    for (const row of mix) {
      const role = row.id;
      const host = controls.get(role);
      if (role !== 'bell') {
        host.show.textContent = isOpen(role) ? 'Focus' : 'Open';
        host.show.setAttribute('aria-label', host.show.textContent + ' ' + title(role) + ' window');
      }
      const remote = isOpen(role) && windows.get(role);
      if (remote) {
        remote.take.textContent = $('which').textContent;
        remote.body.dataset.character = take?.character || 'Bright';
      }
      for (const panel of remote ? [host, remote] : [host]) {
        for (const mode of ['solo', 'mute'])
          panel[mode].setAttribute('aria-pressed', String(row.mode === mode));
        panel.now.textContent = only.checked && !isOpen(role) ? 'Closed' :
          !row.audible ? 'Muted' : row.mode === 'solo' ? 'Solo' : playing ? 'Playing' : 'Ready';
        panel.stem.disabled = busy || voiceBusy || !take;
      }
    }
    for (const id of ['room', 'mix', 'save']) $(id).disabled = busy || voiceBusy || !take;
    $('load').disabled = busy || starting || voiceBusy;
    play.disabled = starting || voiceBusy || !take || (busy && !playing);
    play.textContent = playing ? 'Stop' : played ? 'Replay' : 'Play';
    again.disabled = busy || starting || voiceBusy || !take;
    for (const button of settings) button.disabled = busy || starting || voiceBusy;
    refreshVoice();
  }

  function toggle(role, mode) {
    if (modes.get(role) === mode) modes.delete(role);
    else modes.set(role, mode);
    refresh();
  }

  function wire(doc, container, role, panel) {
    for (const mode of ['solo', 'mute', 'stem']) {
      const button = doc.createElement('button');
      const stem = mode === 'stem';
      button.textContent = stem ? 'Download stem' : title(mode);
      button.className = mode;
      button.setAttribute('aria-label', (stem ? 'Download stem for ' : title(mode) + ' ') + title(role));
      button.onclick = () => stem ? downloadPart(role) : toggle(role, mode);
      if (stem && panel.window) container.parentNode.append(button);
      else container.append(button);
      panel[mode] = button;
    }
    return panel;
  }

  function openPart(role) {
    if (isOpen(role)) { windows.get(role)?.window.focus(); return; }
    const height = role === 'voice' ? 800 : 445;
    const w = window.open('', '_blank', 'popup,width=415,height=' + height + ',resizable=yes,scrollbars=yes');
    if (!w) {
      feedback.textContent = 'Window blocked. You can still control all five players here.';
      return;
    }
    const doc = w.document;
    doc.documentElement.lang = 'en';
    doc.title = 'Open Air · ' + title(role);
    const css = doc.createElement('link');
    css.rel = 'stylesheet';
    css.href = $('skin').href;
    doc.head.append(css);
    doc.body.className = 'role-window';
    doc.body.innerHTML = `<main>
      <header><span>Open Air</span><span>Player ${roles.indexOf(role) + 1}</span></header>
      <h1>${title(role)}</h1><p id="take"></p><p id="now" class="small" role="status"></p>
      <div class="choices"></div><p class="small" id="progress" role="status"></p></main>`;
    const progress = doc.getElementById('progress');
    const buttons = doc.querySelector('.choices');
    windows.set(role, wire(doc, buttons, role, {
      window: w, body: doc.body, take: doc.getElementById('take'), now: doc.getElementById('now'), progress
    }));
    buttons.parentNode.append(progress);
    if (role === 'voice') wireVoice(doc, buttons.parentNode, windows.get(role));
    progress.textContent = 'This player shares the clock and room with the Bell window.';
    w.addEventListener('pagehide', () => {
      if (windows.get(role)?.window === w) {
        windows.delete(role);
        refresh();
      }
    }, { once: true });
    refresh();
  }

  for (const role of roles) {
    const row = document.createElement('div');
    row.className = 'instrument';
    const label = document.createElement('div'), head = document.createElement('h2');
    const now = document.createElement('span'), show = document.createElement('button');
    head.textContent = title(role);
    label.append(head, now);
    row.append(label);
    if (role === 'bell') {
      show.textContent = 'Here';
      show.className = 'here';
      show.disabled = true;
      show.setAttribute('aria-label', 'Bell in this window');
    } else show.onclick = () => openPart(role);
    const panel = wire(document, row, role, { now, show });
    row.insertBefore(show, panel.stem);
    controls.set(role, panel);
    $('parts').append(row);
  }
  wireVoice(document, $('family'), controls.get('voice'));

  function stop() {
    ++generation;
    if (playing || starting) engine.stop();
    playing = starting = false;
  }

  function select(next) {
    stop();
    take = next;
    played = false;
    for (const button of settings) {
      const key = button.dataset.character ? 'character' : 'duration';
      button.setAttribute('aria-pressed', String(button.dataset[key] === take[key]));
    }
    document.body.dataset.character = take.character;
    $('which').textContent = take.character + ' · ' + title(take.duration) + ' · ' + take.score.seed;
    $('takeLink').hidden = !take.search;
    if (take.search) $('takeLink').href = take.search;
    feedback.textContent = 'Play this performance or start another take with the same character and duration.';
    refresh();
  }

  function change(next) {
    select(next);
    // Keep shared links current when selecting another take on a linked page.
    if (location.search && location.protocol !== 'file:')
      history.replaceState(null, '', location.pathname + (next.search || ''));
  }

  async function start() {
    const serial = ++generation;
    starting = true;
    refresh();
    feedback.textContent = 'Preparing the ensemble…';
    try {
      const ok = await engine.replay(take.score, rows());
      if (serial !== generation) return;
      if (!ok) throw Error('Playback was interrupted. Press Play to try again.');
      playing = played = true;
      starting = false;
      feedback.textContent = 'Playing. Another take starts a new performance.' + (customVoice ? ' My voice is active.' : '');
      refresh();
    } catch (error) {
      if (serial !== generation) return;
      stop();
      refresh();
      feedback.textContent = error.message;
    }
  }

  function clearDownload() {
    if (lastUrl) URL.revokeObjectURL(lastUrl);
    if (lastCopy?.isConnected) lastCopy.replaceWith('Export complete.');
    lastCopy = lastUrl = null;
    personalDownload = false;
    output.textContent = '44.1 kHz · 24-bit PCM · Original levels';
  }

  function offer(blob, name, personal = false) {
    clearDownload();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.textContent = 'Save ' + name;
    output.replaceChildren(link);
    link.click();
    personalDownload = personal;
    lastUrl = link.href;
    return link;
  }

  async function downloadPart(role) {
    if (busy || voiceBusy || !take) return;
    const revision = voiceRevision;
    const score = take.score, name = 'Open-Air-' + score.seed + '-' + title(role) + '.wav';
    const message = text => {
      output.textContent = text;
      const panel = windows.get(role);
      if (panel) panel.progress.textContent = text;
    };
    busy = true;
    refresh();
    message('Preparing ' + name + '…');
    try {
      const blob = await engine.printPart(score, role, percent => message(title(role) + ' · ' + percent + '%'));
      if (revision !== voiceRevision) return;
      const link = offer(blob, name, customVoice && ['voice', 'room', 'mix'].includes(role));
      const panel = windows.get(role);
      if (panel) {
        lastCopy = link.cloneNode(true);
        panel.progress.replaceChildren(lastCopy);
      }
    } catch (error) { message('Export failed. ' + error.message); }
    finally { busy = false; refresh(); }
  }

  only.onchange = refresh;
  for (const button of settings) button.onclick = () => {
    const character = button.dataset.character || take?.character || 'Bright';
    const duration = button.dataset.duration || take?.duration || 'short';
    if (character === take?.character && duration === take?.duration) return;
    try { change(OpenAir.fresh(character, duration, take?.score.seed)); }
    catch (error) { feedback.textContent = error.message; }
  };
  play.onclick = () => {
    if (!playing) return start();
    stop();
    refresh();
    feedback.textContent = 'Stopped. Replay keeps this take.';
  };
  again.onclick = () => {
    try { change(OpenAir.fresh(take.character, take.duration, take.score.seed)); start(); }
    catch (error) { feedback.textContent = error.message; }
  };
  $('room').onclick = () => downloadPart('room');
  $('mix').onclick = () => downloadPart('mix');
  $('save').onclick = () => offer(new Blob([JSON.stringify(take.score)], { type: 'application/json' }),
    'Open-Air-' + take.score.seed + '.json');
  $('load').onclick = () => $('scoreFile').click();
  $('scoreFile').onchange = async event => {
    const file = event.target.files[0];
    if (!file || busy || voiceBusy) return;
    busy = true;
    refresh();
    try {
      if (file.size > 16 * 1024 * 1024) throw Error('Score too large. Open a Short or Long quintet score.');
      change(OpenAir.fromScore(JSON.parse(await file.text())));
      feedback.textContent = 'Score loaded. Press Play to hear it.';
    } catch (error) { feedback.textContent = 'Could not load score. ' + error.message; }
    finally { busy = false; event.target.value = ''; refresh(); }
  };
  window.addEventListener('pagehide', () => {
    stop();
    for (const panel of windows.values()) if (!panel.window.closed) panel.window.close();
    windows.clear();
    clearDownload();
    restoreVoice();
    voiceMessage = defaultVoice;
    feedback.textContent = 'Press Play or Replay to hear this take.';
    refresh();
  });
  setInterval(() => {
    for (const [role, panel] of windows) {
      if (panel.window.closed) { windows.delete(role); refresh(); }
    }
    if (playing && !engine.state().playing) {
      stop();
      refresh();
      feedback.textContent = 'Finished. Replay keeps this performance.';
    }
  }, 400);

  try { select(OpenAir.fromLink(location.search) || OpenAir.fresh('Bright', 'short')); }
  catch (error) {
    refresh();
    feedback.textContent = error.message + ' Choose a character or duration to start fresh.';
  }
}, { once: true });
