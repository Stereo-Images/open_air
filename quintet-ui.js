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
        panel.stem.disabled = busy || !take;
      }
    }
    for (const id of ['room', 'mix', 'save']) $(id).disabled = busy || !take;
    $('load').disabled = busy || starting;
    play.disabled = starting || !take;
    play.textContent = playing ? 'Stop' : played ? 'Replay' : 'Play';
    again.disabled = busy || starting || !take;
    for (const button of settings) button.disabled = busy || starting;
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
    const w = window.open('', '_blank', 'popup,width=415,height=445,resizable=yes,scrollbars=yes');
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
      feedback.textContent = 'Playing. Another take starts a new performance.';
      refresh();
    } catch (error) {
      if (serial !== generation) return;
      stop();
      refresh();
      feedback.textContent = error.message;
    }
  }

  function offer(blob, name) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = name;
    link.textContent = 'Save ' + name;
    output.replaceChildren(link);
    link.click();
    if (lastUrl) URL.revokeObjectURL(lastUrl);
    if (lastCopy?.isConnected) lastCopy.replaceWith('Export complete.');
    lastCopy = null;
    lastUrl = link.href;
    return link;
  }

  async function downloadPart(role) {
    if (busy || !take) return;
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
      const link = offer(blob, name);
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
    if (!file || busy) return;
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
    if (lastUrl) URL.revokeObjectURL(lastUrl);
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
