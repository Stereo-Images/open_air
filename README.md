# Open Modular

**v0.1.0 · Development release**

*Generative bell music by Aaron Koppel / Stereo Images.*

**[Open the player](https://stereo-images.github.io/open_modular/)**

One lead bell plays short, low-register phrases over softer organ voices and automatic bass. An optional drummer adds intermittent 808-style kick, hi-hats, occasional snare at 110–130 BPM. Warm, inviting harmony is the guiding reference: the bell-and-organ arrangement from the earlier 110–130 BPM version, rather than the later four-bell texture.

Open Modular develops separately from [Open](https://github.com/Stereo-Images/open). The original player and its two-track release remain unchanged.

## Listening

1. Visit the **[Open page](https://stereo-images.github.io/open_modular/)** and click **Open** once for each player window you want.
2. Set each player's overall **Performance length**, and choose the root tone in the window you will start from.
3. Optionally click **Add drummer** for one separate drummer window. Its **Drummer level** slider runs from mute to 100% of the restrained mix.
4. Press **Play once** in a melodic player. All open players in that room start together.
5. Keep that window open: it supplies the audio for the whole ensemble. **Stop** in any player stops the ensemble.

The other windows contribute pitched voices without creating duplicate audio outputs. Up to eight melodic windows and one drummer can join. Four melodic windows provide one lead bell, up to three organ voices, and automatic bass; extra players take turns. Closing a supporting window removes future entries while its scheduled sounds finish. Keep the audio-host window open.

Use the same desktop browser, profile, and site for all windows. Root tuning is **110–200 Hz**, default **121 Hz**. Use `?room=name` for a separate ensemble on the same computer. New windows inherit the starting player's Short or Long choice, but individual finite voices retain their own end times. Save the score and reopen all windows after updating.

## Reference arrangement

New performances use **score format 59**. The public project version remains **v0.1.0**. The nine-note opening has its own clock before the metered study. Four melodic windows give the full voicing. Smaller groups keep the melody with fewer supporting voices.

In Long, the reference melody moves through scale degrees **3, 2, 1, 7 below, 2, 3, 4, 5, 6**. Strikes arrive at **0, 4, 8, 11, 14, 20, 25, 32 and 34 seconds** from the first bell. The bass moves I–IV–ii–IV in pairs. At 34 seconds the bass drops out and a single quiet organ tonic supports the sixth for five seconds. Short uses 40% of each duration. Above the bell ceiling the upper parts move down an octave together.

A seeded draw gives the reference phrase 40% of the time, a melodic variant 35%, and a voicing and timing variant 25%. The study chooses its route independently. At 121 Hz, Long seed 42 with player seeds 81, 217, 353 and 489 reproduces the first 42 pitched events from format 35. Fresh player seeds vary the sound. No recording or seed lookup is used.

Bells use the pitch-relative filter, per-strike FM curves, 5 ms attack and original room send. Organ voices keep their 0.18–0.4 second attack, 0.45 second release, slow flange, filter movement and 30% send throughout. The closing fade remains. Earlier scores keep their own rendering paths.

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

The opening replaces the first filter sweep from formats 56–58. It leaves the exposed sixth unfiltered by the rhythmic gesture.

## Bell swell in the groove

The groove still exposes the lead for about eight bars in Long or four in Short. Bass and organ entries pause while the tails decay.

The low-pass opens from 22% of the normal cutoff to full brightness on beats two and four, then closes over half a beat.

## Second-half rhythm change

Short and Long switch the drum feel on the first active bar boundary after the midpoint of the sounding form. Each hi-hat bar is compressed into half a bar and played twice, doubling its rate while retaining its accents and open/closed pattern; sixteenth-note figures become thirty-seconds. Every other kick is retained, halving the kick rate, including through the closing thinning. Snare punctuation, pitched voices, bell swells and the shared tempo remain unchanged. Hat level and echo timing stay at their existing settings; hats have half-length envelopes. The change persists through the remaining drum passages, which keep their existing fades and stops. Earlier saved scores keep their original rhythms.

## Percussion ending and subtle hat shading

Both durations let the final percussion passage dissolve beneath the pitched ensemble. Across its last eight bars in Short or twelve in Long, kicks thin to occasional downbeats and stop first, snare punctuation ceases, and hats reduce to two then one quiet strike per bar. Existing sparse passages remain sparse. No new hats occur within 4.5 seconds of the nominal drum exit, leaving time for all eight existing echoes to finish naturally before the cutoff and before the final bell and organ tails.

The closing hat echoes gently darken from 8 kHz to 4.5 kHz while their gain fades to zero. The existing eight-repeat, 38% decay remains; no extra feedback or extra repeats are added. Elsewhere, one slow seeded 73-second cycle changes hat decay by at most ±3% and the hat low-pass cutoff by at most ±2%. Timing, pitches, chord pace and bell-swell automation are unchanged. Format 58 stores the shading and ending markers for matching playback and export; older scores retain their original sound.

## Drum windows and room motion

The optional drummer follows the reference's seeded **110–130 BPM** passages, with tempo fixed within each passage. Its 808-style kit establishes a dry foreground against the wet bells and organ. The kick establishes quarter notes during the active grooves. Across Long’s closing recollection, it thins to half notes, then occasional downbeats, then silence. Snare punctuation stops, and hats lose density and level as the coda approaches. Closed/open metallic hats retain a remembered four-bar motif, with offbeat pickups, brief sixteenth-note flurries and deliberate holes; at most six hats sound per bar before the second-half shift, and up to twelve after it. Occasional snare punctuation stays sparse: at most one per eight bars, with an 88% offbeat preference. Drum attacks use exact sixteenth-note subdivisions (thirty-seconds for doubled hats) of the same clock, with no timing jitter or triplets.

Long performances with a drummer add one muted three-tap snare pickup before the second rhythmic stretch. The taps occupy the last one-and-a-half beats, rise gently in level, and finish half a beat before the entry. Short performances and ordinary chord changes receive no pickup.

The hats alternate fuller phrases with quieter eight-bar passages on beats two and four. In Long, the drummer varies a few bars between 48% and 76% of the way from the second groove’s entrance to the start of the fade. A short open offbeat closes on the next sixteenth. A three-stroke closed figure leans on its middle note and falls away. The seed chooses which comes first in each eight-bar phrase. Only whole bars qualify, and the drummer skips an open figure that would land on the snare.

The middle of the second groove varies the hat pattern. Both hat sounds and their echoes stay at 70% of their earlier level. The ride remains silent.

The muted kick settles at **42 Hz** through a flat **160 Hz** low-pass. Its upper body harmonics are reduced, and a separate damper fades the sustained body out within **300 ms**. The independent **12 ms** attack retains its level and shape, so the pulse stays defined while the body is quieter, darker and shorter. Its existing **6 dB** dry lift remains. Hats gain **14 dB** on their dry path, a brief **6 ms** body shoulder and a small seeded noise component alongside the six-oscillator metallic bank; their high-pass opens to **5.5 kHz**. The shared kit compressor is removed for new performances so the kick does not duck the hat attacks. Gentle saturation still rounds the combined kit peaks.

Eight alternating hat echoes retain their dotted-eighth timing and 38% feedback-equivalent decay. They branch before the new dry gains, making the immediate hits more prominent relative to their echoes. The drummer's **0–100%** level controls the whole kit and echoes together over a **20 ms** ramp. Without a drummer, the pitched ensemble continues alone.

Format 59 uses a fixed 4.2 kHz low-pass on the 25-second spectral room return. Formats 41–58 keep the drum-responsive wet filter.

Dry hats retain the slow 40–80 second drift around 10 kHz with Q 0.65.

## Keeping a performance

Expand **Keep a performance** in a player to save the captured ensemble score, load a score, replay it, or export WAV. Full-performance generation uses the participating group and its drummer level, or the last group when stopped. Keep the **JSON**: a seed alone does not record live membership or level changes.

Exports are **44.1 kHz, 16-bit stereo WAV**. Rendering retains the complete room, trimming only final padding below −80 dBFS with at least two seconds beyond the dry notes and the last above-threshold sample. Interior gaps are never trimmed. Supported browsers schedule long exports in small batches and release finished voices. Browsers without offline suspension schedule the score upfront; long exports still require substantial memory.

Saved formats **1–18 and 22–57** retain their historical planners and rendering, including the later four-bell experiments. [Format-38 notes](docs/harmonic-variation.md) and [format-39/40 notes](docs/dub-refinements.md) document those earlier experiments. The separate solo player retains its sound and generator.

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
