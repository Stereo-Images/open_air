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

  // A Short arrangement for the recorded voice. Work on planned notes, so
  // the original seed, saved score and the underlying player draws stay intact.
  function arrangeShort(groups, score) {
    if (score.version !== 79) return null;
    const voice = groups.flatMap(g => g.notes).filter(n => n.recorded && n.kind === 'arpeggio');
    const roots = groups.filter(g => g.notes.some(n => n.kind === 'bass'));
    if (roots.length !== 9 || voice.length < 8) return null;
    // Leave incomplete scores and older recorded openings as written.
    const intro = voice.filter(n => n.time < roots[1].time);
    if (intro.length !== 7 || !intro.slice(0,4).every(n => n.legato && n.introRelease)) return null;
    const study = planner('short', score.seed, score.tone);
    const callNotes = study.studyLine[0].arpeggio;
    if (intro.some((n,i) => Math.abs(n.time - roots[0].time - callNotes[i].offset) > .001 ||
        Math.abs(n.freq - callNotes[i].note.freq) > .001)) return null;
    const beat = 60 / voice[0].bpm, end = roots[8].time, gap = end - beat;
    const close = end + 24*beat;
    const opening = voice.slice(0,4);
    const last = voice.at(-1);
    if (last.time < close - .001 || last.time > close + beat ||
        roots.some((g,i)=>Math.abs(g.time-roots[0].time-study.studyLine[i].at)>.01)) return null;
    // Leave the room ringing. Remove even the quiet final kit pickup.
    for (let i=groups.length-1; i>=0; --i) {
      const g=groups[i];
      if (g.time >= gap-.0001 && g.time < end-.0001 &&
          g.notes.every(n=>['snare','hat','kick'].includes(n.kind))) groups.splice(i,1);
    }
    function sing(lead, time, changes, salt) {
      const note = {...lead, time, airSeed:(lead.airSeed^salt)>>>0, ...changes};
      groups.push({time, ending:false, notes:[note]});
    }
    // Select nearby chord tones, preferring thirds over fourths and fifths.
    // Give the soloist the attack and the fast passing figures.
    for (const lead of voice) {
      if (!lead.legato || lead.time >= close-.001) continue;
      const final = lead.time >= end-.001;
      if (!final && (lead.time<roots[5].time-.001 || lead.time>=roots[6].time-.001)) continue;
      const tones=study.studyLine[final ? 8 : 5].chord.tones;
      const pitch=Math.round(12*Math.log2(lead.freq/score.tone));
      for (const side of final ? [-1,1] : [-1]) {
        const offset=[3,4,5,7,8,9].map(d=>d*side).find(d=>
          tones.includes(((pitch+d)%12+12)%12) &&
          lead.freq*2**(d/12)>=110 && lead.freq*2**(d/12)<=520);
        if (offset===undefined) continue;
        const delay=side<0 ? .035 : .061;
        sing(lead,lead.time+delay,{
          freq:lead.freq*2**(offset/12), pan:side*.33,
          duration:lead.duration-delay, volume:lead.volume*(final ? (side<0 ? .51 : .39) : .46)
        },side<0?0x50155a:0x36cba2);
      }
    }
    // Anticipate each chorus with two notes from the opening call.
    const pickup=[opening[0],opening[2]];
    function call(start,tag) {
      const chop=tag==='second';
      const gain=tag==='final' ? .92 : 1;
      for (const [i,source] of pickup.entries()) {
        const time=start+i*beat;
        const cut=chop && i===1;
        const volume=(i ? .0169 : .0159)*gain;
        const note={pickup:tag, pan:i ? .065 : -.065, volume,
          duration:(cut ? .42 : i ? .79 : .68)*beat,
          introRelease:0, dotted:false};
        sing(source,time,note,0);
        if (cut) {
          // Reuse the actual vowel onset twice, without dotted taps cluttering
          // the downbeat. Only the last two sixteenths are gated.
          for (const [offset,level,length] of [[.5,.70,.185],[.75,.88,.165]]) {
            sing(source,time+offset*beat,{...note, sliceOf:note.duration,
              duration:length*beat, volume:volume*level},0);
          }
        }
      }
    }
    call(roots[3].time-2*beat,'first');
    call(roots[5].time-2*beat,'second');
    call(gap-2*beat,'final');

    // Two bars: hold the root, skip up an octave on the & of three,
    // anticipate the next bar's root, then answer on the & of two.
    // At half-time let each low note breathe and keep the last two bars still.
    for (const index of [3,5,8]) {
      const group=roots[index], bass=group.notes.find(n=>n.kind==='bass');
      const final=index===8;
      group.notes=group.notes.filter(n=>n!==bass);
      if (!group.notes.length) groups.splice(groups.indexOf(group),1);
      function pluck(offset,beats,octave,level,held=false) {
        const duration=beats*beat, time=group.time+offset*beat;
        const attack=octave ? .014 : .025;
        const envelope={...bass.envelope,attack,decay:duration-attack,
          release:held ? .60 : Math.min(.14,duration*.31),body:octave ? .56 : .66};
        const freq=bass.freq*(octave ? 2 : 1);
        const note={...bass,time,freq,duration,envelope,volume:bass.volume*level,
          highpassHz:Math.max(12,Math.min(55,freq*.3)),roomSend:octave ? .12 : bass.roomSend};
        groups.push({time,ending:false,notes:[note]});
      }
      for (let base=0;base<(final?24:32);base+=8) {
        pluck(base,final?2.44:2.28,false,base===0?1:.91);
        pluck(base+2.5,.64,true,final ? .53 : .63);
        pluck(base+3.5,final?4.48:1.86,false,final ? .84 : .87);
        if (!final) pluck(base+5.5,2.20,false,.71);
      }
      if (final) pluck(24,8,false,.68,true);
    }

    // The first pitch of the opening replaces the closing vocal attack.
    // Stretch the actual seed's rhythm, keeping its tiny asymmetry.
    const start=last.time, stretch=1.45;
    const times=opening.map(n=>start+(n.time-opening[0].time)*stretch);
    for (const [i,n] of opening.entries()) {
      const changes={
        duration:i===3 ? 4*beat : times[i+1]-times[i],
        introRelease:(i===3 ? 3 : .85)*beat, pan:n.pan*.55,
        volume:last.volume*[.84,.74,.78,.80][i]
      };
      if (i===0) {
        Object.assign(last,n,changes,{time:start});
      } else sing(n,times[i],changes,0x17aad2);
    }
    groups.sort((a,b)=>a.time-b.time);
    return {gap,end};
  }

  const api = Object.freeze({ fresh, fromLink, fromScore, arrangeShort });
  if (typeof module === 'object') module.exports = api;
  else root.OpenAir = api;
})(globalThis);
