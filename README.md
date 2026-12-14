# Open Modular

**v0.1.0 · Development release**

*Generative bell music by Aaron Koppel / Stereo Images.*

**[Open the player](https://stereo-images.github.io/open_modular/)**

One lead bell plays short, low-register phrases over softer organ voices and automatic bass. An optional drummer adds intermittent 808-style kick, hi-hats and a soft snare at 110–130 BPM. Warm, inviting harmony is the guiding reference: the bell-and-organ arrangement from the earlier 110–130 BPM version, rather than the later four-bell texture.

Open Modular develops separately from [Open](https://github.com/Stereo-Images/open). The original player and its two-track release remain unchanged.

## Listening

1. Visit the **[Open page](https://stereo-images.github.io/open_modular/)** and click **Open** once for each player window you want.
2. Set each player's overall **Performance length**, and choose the root tone in the window you will start from.
3. Optionally click **Add drummer** for one separate drummer window. Its **Drummer level** slider runs from mute to 100% of the restrained mix.
4. Press **Play once** in a melodic player. All open players in that room start together.
5. Keep that window open: it supplies the audio for the whole ensemble. **Stop** in any player stops the ensemble.

The other windows contribute pitched voices without creating duplicate audio outputs. Up to eight melodic windows and one drummer can join. Four melodic windows provide one lead bell, up to three organ voices, and automatic bass; extra players take turns. Closing a supporting window removes future entries while its scheduled sounds finish. Keep the audio-host window open.

Use the same desktop browser, profile, and site for all windows. Root tuning is **110–200 Hz**, default **121 Hz**. Use `?room=name` for a separate ensemble on the same computer. New windows inherit the starting player's Short or Long choice, but individual finite voices retain their own end times. Save the score and reopen all windows after updating.

## Opening phrases

New performances use **score format 66**. The public project version remains **v0.1.0**. The opening has its own clock before the metered study. Four melodic windows give the full voicing. Smaller groups keep the melody with fewer supporting voices.

Each Long opening takes six to twelve gestures from the earlier four-part bell and organ generator. The ensemble seed determines the melodic line, supporting harmony and intervals between attacks. A separate draw can thin one later gesture to bell and organ alone. Some phrases finish before that happens.

Short scales the durations to 40%, with a minimum of 0.8 seconds per gesture, and trims whole gestures to fit 17 seconds. Save the ensemble score to recall a performance with its original player sounds.

The bell keeps one harmonic profile apart from the short exposed passage with the drummer. Its two carriers sit about 1.2 cents either side of the written pitch, with a 2:1 FM ratio, a base modulation index of 0.85 and a 72/28 balance. Bells use the pitch-relative filter, per-strike FM curves, 5 ms attack and original room send. Organ voices keep their 0.18–0.4 second attack, 0.45 second release, slow flange, filter movement and 30% send throughout. The closing fade remains. Earlier scores keep their own rendering paths.

**Short lasts about 2–3 minutes; Long lasts 10–15 minutes, including the room decay.** New windows share the original study clock. Short uses an opening, one groove, open space and a remembered ending. Long moves from opening to first groove, open space, main groove, recollection and coda. Its main groove continues into recollection on the same clock, thinning toward the ending instead of restarting after another long dropout.

New performances choose roughly equally among three harmonic climates. These examples use C for readability; the root control sets the actual tuning.

| Route | Chord sequence | Example in C |
| --- | --- | --- |
| Luminous | Imaj9 → ii7 → IVsus2 → vi9 | Cmaj9 → Dm7 → Fsus2 → Am9 |
| Cool Dorian | i9 → IV6 → v9 → isus2 | Cm9 → F6 → Gm9 → Csus2 |
| Borrowed light | Imaj9 → iii7 → bVIImaj9 → Isus2 | Cmaj9 → Em7 → B♭maj9 → Csus2 |

The luminous route retains the earlier I–ii–IV–vi direction. Dorian uses a minor tonic, major IV and minor v; Borrowed light introduces one B♭-major color before returning through the suspended tonic. No route modulates or substitutes a different progression in later sections.

The four slots alternate richer and sparser voicings. A sus2 slot has at most one organ voice beneath the bell, with no third or seventh added; bass can continue underneath. Rich slots vary between two and three organ voices as passes return, within the available pitch classes and register. Organ voicings omit the chord root and use the reference’s economical voice leading; thirds, sevenths and ninths emerge from those shells instead of forcing a ninth into every full voicing. Seventh chords naturally use fewer voices than ninth chords. The bass supplies the root or a planned inversion, and the lead can use the root melodically. Bass establishes the roots on the first pass, then occasionally uses a fifth or third in the same chord, held through that harmonic span; the borrowed chord keeps its root.

After the opening, uneven chord lengths follow the beat grid. Short gives each chord one to three bell attacks and Long gives it three to six. Later recollections fit the opening figure to the current harmony.

The opening stays clear of the rhythmic filter sweep, which enters later with the drums.

## Bell swell in the groove

The groove still exposes the lead for about eight bars in Long or four in Short. Bass and organ entries pause while the tails decay.

The low-pass opens from 22% of the normal cutoff to full brightness on beats two and four, then closes over half a beat.

## Sixteen bars of changing pulse

Short starts with sparse offbeats and reserves sixteen bars of its single groove for the change. It starts after up to four bars, depending on the space before the closing fade.

Long leaves the last bar of each sixteen-bar phrase in the first groove free of new drum attacks. Bells, organ and echoes continue. The second groove establishes the beat for sixteen bars before the rates begin to change. Both lengths leave a small gap in the hats at eight-bar boundaries before the transition.

Over 64 beats, the kick rate falls continuously from full to half speed while the offbeat hat rate rises from full to double. The two lines move between grid points, completing 48 kicks and 96 hats. The hat strokes shorten as they accelerate. The existing motif returns at double speed over half-time kicks. Harmony, snare, echo times and bell swells keep their clocks.

## Backbeat

After the sixteen-bar transition, a muted snare enters on beat four. Eight bars later it plays on two and four, with a little more weight on four. Seeded two-bar phrases answer offbeat accents with softer pickups and displaced backbeats. Some second beats arrive early or late, and the occasional fourth beat arrives half a beat early. The quiet sixteenths swing with the hats. Each eighth bar leaves out a backbeat. Each sixteenth bar drops the regular kick pattern for a measure; a genuine chord change can still receive its arrival accent.

After the tempo change, closed hats mark every beat and brief, softer open hats fall on the intervening eighth notes. Each opening is cut by the following closed stroke. Quiet swung sixteenth pickups skip around this steady pulse in answering phrases; faster tempos use fewer pickups. Whole beats stay straight, while the ghost strokes share the snare's 54–56% swing. Hats close to snare hits pull back, and chord arrivals retain their paired kick and closed-hat accents.

This pattern applies to complete settled-groove bars in both Short and Long, across all harmony routes and seeds. It stops before the closing fade. The sixteen-bar linear transition and every non-hat event retain their existing timing and sound. The muted kick, hat mix, drummer level, choke and echo signal chains remain in use. Saved format 65 scores retain their earlier offbeat-led articulation; new performances use format 66. The new format permits up to 560 events per rolling minute to accommodate the continuous pulse and light pickups, while formats 45–65 keep their 480-event limit and all formats retain their total-event and duration bounds.

Short borrows time from the open space following the groove to fit the backbeat within its original duration. Long develops it across the second groove. The new rhythm uses the existing dry kit and softened snare sound. Earlier score files keep their own patterns.

## Continuous chords and a delayed bass return

In both Short and Long, new bass attacks stop when the sixteen-bar linear drum transition begins. The last bass voice completes its existing envelope naturally. Upper organ chords continue with their generated voicings, levels and harmonic timing, and their shared reverb keeps sounding. The organ adds no replacement low voice. The bell retains its notes and rhythm at 70% of its usual level during this passage, leaving more space for the changing percussion and continuous harmony.

The kick slows to half speed while the hats double at the same linear rates as before. Small seeded velocity contours, hat-decay changes and quiet offbeat snare pickups continue through the last eight bars. After the transition, the new groove plays for two complete bars without bass. On the following downbeat, the bass returns under the chord already in progress, at its normal level and with its normal soft attack. Its duration fits the next harmonic boundary, with a minimum 0.6-second voice to avoid a clipped return. Subsequent bass notes resume the existing block rhythm.

This is ordinary behavior across seeds and routes, including Luminous Seed 42, with no special arrangement for that seed. Without a drummer, the pitched ensemble continues uninterrupted. Solo performances keep their single instrument; smaller groups keep their existing supporting voices.

Formats 64–66 mark the returning bass note with `bassReturn: true`. The rest is encoded by omitting bass attacks, so no global pitched or reverb fade is needed in live playback, replay or export. Saved format 63 scores retain their percussion clearing, and format 62 scores retain their exposed bell passage and saved tuning.

## Chord arrivals

During active grooves in both Short and Long, a genuine change of harmony receives one kick and a short closed hi-hat together. Revoicings of the same chord do not trigger this accent. The bass return after the two settled bars also receives the pair. Chord timing, melody, organ swells, bass envelopes and the underlying half-time pulse retain their existing clocks.

An existing kick within 120 ms is reused, with nearby duplicate kicks removed. The closed hat replaces strokes within half a beat around the arrival, leaving room for the marker and keeping the rest of the syncopated hat phrase intact. These are ordinary generated kit notes: they retain the muted kick, quiet hat mix, saturation, drummer level and echo paths. The organ and its room are never ducked.

The sixteen-bar linear transition, the first groove's full-bar turnaround rests, and the closing percussion dissolution receive no new accents. The transition therefore retains its exact kick and hat timing. Formats 65 and 66 use these chord accents; saved format 64 scores and recipes keep their previous arrangement. The rule applies across seeds and all three harmony routes, including Luminous Seed 42.

## Percussion ending and subtle hat shading

Both durations let the final percussion passage dissolve beneath the pitched ensemble. Across its last eight bars in Short or twelve in Long, kicks thin to occasional downbeats and stop first, snare punctuation ceases, and hats reduce to two then one quiet strike per bar. Existing sparse passages remain sparse. No new hats occur within 4.5 seconds of the nominal drum exit, leaving time for all eight existing echoes to finish naturally before the cutoff and before the final bell and organ tails.

The closing hat echoes gently darken from 8 kHz to 4.5 kHz while their gain fades to zero. The existing eight-repeat, 38% decay remains; no extra feedback or extra repeats are added. Elsewhere, one slow seeded 73-second cycle changes hat decay by at most ±3% and the hat low-pass cutoff by at most ±2%. Timing, pitches, chord pace and bell-swell automation are unchanged. Formats 58 onward store the shading and ending markers for matching playback and export; older scores retain their original sound.

## Drum windows and room motion

The optional drummer follows the reference's seeded **110–130 BPM** passages, with tempo fixed within each passage. Its 808-style kit establishes a dry foreground against the wet bells and organ. The kick establishes quarter notes during the active grooves. Across Long’s closing recollection, it thins to half notes, then occasional downbeats, then silence. Snare punctuation stops, and hats lose density and level as the coda approaches. Closed/open metallic hats retain a remembered four-bar motif, with offbeat pickups, brief sixteenth-note flurries and deliberate holes; at most six hats sound per bar before the transition, and up to twelve after it. Before the transition, the snare plays sparsely and favors offbeats.

Long performances with a drummer add one muted three-tap snare pickup before the second rhythmic stretch. The taps occupy the last one-and-a-half beats, rise gently in level, and finish half a beat before the entry. Short performances and ordinary chord changes receive no pickup.

Before the transition, the hats alternate fuller phrases with quieter passages on beats two and four. In earlier Long scores, the drummer varies a few bars between 48% and 76% of the way from the second groove’s entrance to the start of the fade. A short open offbeat closes on the next sixteenth. A three-stroke closed figure leans on its middle note and falls away. The seed chooses which comes first in each eight-bar phrase. Only whole bars qualify, and the drummer skips an open figure that would land on the snare.

The middle of the second groove varies the hat pattern. Both hat sounds and their echoes stay at 70% of their earlier level. The ride remains silent.

The muted kick settles at **42 Hz** through a flat **160 Hz** low-pass. Its upper body harmonics are reduced, and a separate damper fades the sustained body out within **300 ms**. The independent **12 ms** attack retains its level and shape, so the pulse stays defined while the body is quieter, darker and shorter. Its existing **6 dB** dry lift remains. Hats gain **14 dB** on their dry path, a brief **6 ms** body shoulder and a small seeded noise component alongside the six-oscillator metallic bank; their high-pass opens to **5.5 kHz**. The shared kit compressor is removed for new performances so the kick does not duck the hat attacks. Gentle saturation still rounds the combined kit peaks.

Eight alternating hat echoes retain their dotted-eighth timing and 38% feedback-equivalent decay. They branch before the new dry gains, making the immediate hits more prominent relative to their echoes. The drummer's **0–100%** level controls the whole kit and echoes together over a **20 ms** ramp. Without a drummer, the pitched ensemble continues alone.

Formats 59–66 use a fixed 4.2 kHz low-pass on the 25-second spectral room return. Formats 41–58 keep the drum-responsive wet filter.

Dry hats retain the slow 40–80 second drift around 10 kHz with Q 0.65.

## Keeping a performance

Expand **Keep a performance** in a player to save the captured ensemble score, load a score, replay it, or export WAV. Full-performance generation uses the participating group and its drummer level, or the last group when stopped. Keep the **JSON**: a seed alone does not record live membership or level changes.

Exports are **44.1 kHz, 16-bit stereo WAV**. Rendering retains the complete room, trimming only final padding below −80 dBFS with at least two seconds beyond the dry notes and the last above-threshold sample. Interior gaps are never trimmed. Supported browsers schedule long exports in small batches and release finished voices. Browsers without offline suspension schedule the score upfront; long exports still require substantial memory.

Saved formats **1–18 and 22–61** retain their historical planners and rendering, including the later four-bell experiments. [Format-38 notes](docs/harmonic-variation.md) and [format-39/40 notes](docs/dub-refinements.md) document those earlier experiments. The separate solo player retains its sound and generator.

## Running locally

```sh
git clone https://github.com/Stereo-Images/open_modular.git
cd open_modular
node tests/serve.cjs
```

Open [http://127.0.0.1:4173/](http://127.0.0.1:4173/). Opening the HTML directly as a file is insufficient.

The instrument uses the Web Audio API and has no runtime dependencies. Development checks:

```sh
npm ci --ignore-scripts
npm test
npx playwright install --with-deps --only-shell chromium firefox webkit
npm run test:browser
```

See [the testing notes](tests/README.md) for coverage and rendering tolerances. Automated checks verify scheduling and audio properties; listening determines whether the density and phrasing work musically.

## Origins and license

The starting point was the November 6, 2026 modular revision of Open, [b6e6aca](https://github.com/Stereo-Images/open/commit/b6e6acafdf3dfd01612954d8f92e1f6c99583326). This repository develops that instrument independently.

[MIT License](LICENSE). Copyright (c) 2026 Aaron Koppel.


