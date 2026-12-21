# Open Modular

**v0.1.0 · Development release**

*Generative bell music by Aaron Koppel / Stereo Images.*

**[Public player](https://stereo-images.github.io/open_modular/)**

## Melody and choir experiment

This branch adds an **Arrangement** menu to the desktop player. Run this branch locally to hear the experiment. The public player follows main.

| Arrangement | What to listen for | Score format |
| --- | --- | --- |
| Original | The existing opening, ensemble and pulse study | 61 |
| Melody | The bell leaves a phrase unfinished and supplies the missing note later | 67 |
| Melody + choir | A sustained voice takes the same note and opens from “oh” to “ah” as the harmony moves beneath it | 67 |

Choose the arrangement in the window where you press **Play**. Every new Play draws fresh seeds. For an exact comparison, use saved scores from the same ensemble recipe. Older pulse scores and recipes still play as written.

Both lengths keep their free opening. The planner reads its intervals and rhythm, looks for a shared pitch between two later chords and shapes one line across the changing harmony. In Short, the voice answers in the open space after the groove. In Long, an organ briefly takes on a vowel color in the open space. The main answer waits until the second groove has settled. A second player can join the held note briefly. The closing reply belongs to the bell. With no drummer, the harmonic clock still leads the exchange.

The voice comes from a synthesized vowel source. Overlapping 120–250 ms grains move through the source slowly, aligned to whole pitch periods. The shared mixer identifies the singing player as **Voice**. Its Solo and Mute controls cover the dry sound and room send. The browser generates the voice locally from the score.

The experiment uses the main branch drum arrangement. Score format 67 leaves 62 through 66 available for the separate percussion work. The original Open player remains independent.

## The ensemble

One lead bell plays short, low-register phrases over softer organ voices and automatic bass. An optional drummer adds intermittent 808-style kick, hi-hats, occasional snare at 110–130 BPM. Warm, inviting harmony is the guiding reference: the bell-and-organ arrangement from the earlier 110–130 BPM version, rather than the later four-bell texture.

Open Modular develops separately from [Open](https://github.com/Stereo-Images/open). The original player and its two-track release remain unchanged.

## Listening

1. Visit the **[Open page](https://stereo-images.github.io/open_modular/)** and click **Open** once for each player window you want.
2. Set each player's **Length** and choose the root tone in the window you will start from.
3. Optionally click **Add drummer** for one separate drummer window. Its **Drummer level** slider runs from mute to 100% of the restrained mix.
4. Press **Play once** in a melodic player. All open players in that room start together.
5. Keep that window open: it supplies the audio for the whole ensemble. **Stop** in any player stops the ensemble.

The other windows contribute pitched voices without creating duplicate audio outputs. Up to eight melodic windows and one drummer can join. Four melodic windows provide one lead bell, up to three organ voices, and automatic bass; extra players take turns. Closing a supporting window removes future entries while its scheduled sounds finish. Keep the audio-host window open.

Use the same desktop browser, profile, and site for all windows. Root tuning is **110–200 Hz**, default **121 Hz**. Use `?room=name` for a separate ensemble on the same computer. New windows inherit the starting player's Short or Long choice, but individual finite voices retain their own end times. Save the score and reopen all windows after updating.

## Live mix

Every window shows the same players. **Here** marks this window. To hear one organ note, look for **Organ** and its frequency, then press **Solo** on that row. Solo more rows to hear them together. **Mute** takes a player out of the mix. Press the selected button again to undo it. Selecting Solo or Mute replaces the other setting on that row.

The controls follow the player when it takes a different part. Bass has a separate row when two or more melodic windows are open. The drummer's row controls the entire kit and its echoes, preserving the level set in the drummer window. A soloed player can be resting.

**Reset mix** clears every solo and mute. **Stop** also clears them. You can set up a mix before pressing Play or change it during playback. The music keeps going underneath. These controls affect live listening only. Scores, loaded performances and WAV exports keep all parts and the recorded drummer level.

Changes fade over 20 ms. Muting a pitched player fades its direct sound and stops it feeding the shared room. Existing reverb decays naturally. Soloing only the drums or muting every pitched part also fades out the room return.

## Opening phrases

The original arrangement uses **score format 61**. Both new arrangements use **score format 67**. The public project version remains **v0.1.0**. The opening has its own clock before the metered study. Four melodic windows give the full voicing. Smaller groups keep the melody with fewer supporting voices.

Each Long opening takes six to twelve gestures from the earlier four-part bell and organ generator. The ensemble seed determines the melodic line, supporting harmony and intervals between attacks. A separate draw can thin one later gesture to bell and organ alone. Some phrases finish before that happens.

Short scales the durations to 40%, with a minimum of 0.8 seconds per gesture, and trims whole gestures to fit 17 seconds. Save the ensemble score to recall a performance with its original player sounds.

The bell keeps one harmonic profile throughout the study. Its two carriers sit about 1.2 cents either side of the written pitch, with a 2:1 FM ratio, a base modulation index of 0.85 and a 72/28 balance. Bells use the pitch-relative filter, per-strike FM curves, 5 ms attack and original room send. Organ voices keep their 0.18–0.4 second attack, 0.45 second release, slow flange, filter movement and 30% send throughout. The closing fade remains. Earlier scores keep their own rendering paths.

**Short lasts about 2–3 minutes; Long lasts 10–15 minutes, including the room decay.** New windows share the original study clock. Short uses an opening, one groove, open space and a remembered ending. Long moves from opening to first groove, open space, main groove, recollection and coda. Its main groove continues into recollection on the same clock, thinning toward the ending instead of restarting after another long dropout.

New performances choose roughly equally among three harmonic climates. These examples use C for readability; the root control sets the actual tuning.

| Route | Chord sequence | Example in C |
| --- | --- | --- |
| Luminous | Imaj9 → ii7 → IVsus2 → vi9 | Cmaj9 → Dm7 → Fsus2 → Am9 |
| Cool Dorian | i9 → IV6 → v9 → isus2 | Cm9 → F6 → Gm9 → Csus2 |
| Borrowed light | Imaj9 → iii7 → bVIImaj9 → Isus2 | Cmaj9 → Em7 → B♭maj9 → Csus2 |

The luminous route retains the earlier I–ii–IV–vi direction. Dorian uses a minor tonic, major IV and minor v; Borrowed light introduces one B♭-major color before returning through the suspended tonic. No route modulates or substitutes a different progression in later sections.

The four slots alternate richer and sparser voicings. A sus2 slot has at most one organ voice beneath the bell, with no third or seventh added; bass can continue underneath. Rich slots vary between two and three organ voices as passes return, within the available pitch classes and register. Organ voicings omit the chord root and use the reference’s economical voice leading; thirds, sevenths and ninths emerge from those shells instead of forcing a ninth into every full voicing. Seventh chords naturally use fewer voices than ninth chords. The bass supplies the root or a planned inversion, and the lead can use the root melodically. Bass establishes the roots on the first pass, then occasionally uses a fifth or third in the same chord, held through that harmonic span; the borrowed chord keeps its root.

After the opening, uneven chord lengths follow the beat grid. In Original, Short gives each chord one to three bell attacks and Long gives it three to six. Later recollections fit the opening figure to the current harmony.

The opening stays clear of the rhythmic filter sweep, which enters later with the drums.

## Bell swell in the groove

The groove still exposes the lead for about eight bars in Long or four in Short. Bass and organ entries pause while the tails decay.

The low-pass opens from 22% of the normal cutoff to full brightness on beats two and four, then closes over half a beat.

## Sixteen bars of changing pulse

Short starts with sparse offbeats and reserves sixteen bars of its single groove for the change. It starts after up to four bars, depending on the space before the closing fade.

Long leaves the last bar of each sixteen-bar phrase in the first groove free of new drum attacks. Bells, organ and echoes continue. The second groove establishes the beat for sixteen bars before the rates begin to change. Both lengths leave a small gap in the hats at eight-bar boundaries before the transition.

Over 64 beats, the kick rate falls continuously from full to half speed while the offbeat hat rate rises from full to double. The two lines move between grid points, completing 48 kicks and 96 hats. The hat strokes shorten as they accelerate. The existing motif returns at double speed over half-time kicks. Harmony, snare, echo times and bell swells keep their clocks.

## Percussion ending and subtle hat shading

Both durations let the final percussion passage dissolve beneath the pitched ensemble. Across its last eight bars in Short or twelve in Long, kicks thin to occasional downbeats and stop first, snare punctuation ceases, and hats reduce to two then one quiet strike per bar. Existing sparse passages remain sparse. No new hats occur within 4.5 seconds of the nominal drum exit, leaving time for all eight existing echoes to finish naturally before the cutoff and before the final bell and organ tails.

The closing hat echoes gently darken from 8 kHz to 4.5 kHz while their gain fades to zero. The existing eight-repeat, 38% decay remains; no extra feedback or extra repeats are added. Elsewhere, one slow seeded 73-second cycle changes hat decay by at most ±3% and the hat low-pass cutoff by at most ±2%. Timing, pitches, chord pace and bell-swell automation are unchanged. Formats 58 onward store the shading and ending markers for matching playback and export; older scores retain their original sound.

## Drum windows and room motion

The optional drummer follows the reference's seeded **110–130 BPM** passages, with tempo fixed within each passage. Its 808-style kit establishes a dry foreground against the wet bells and organ. The kick establishes quarter notes during the active grooves. Across Long’s closing recollection, it thins to half notes, then occasional downbeats, then silence. Snare punctuation stops, and hats lose density and level as the coda approaches. Closed/open metallic hats retain a remembered four-bar motif, with offbeat pickups, brief sixteenth-note flurries and deliberate holes; at most six hats sound per bar before the transition, and up to twelve after it. Occasional snare punctuation stays sparse: at most one per eight bars, with an 88% offbeat preference. Outside the transition, drum attacks use exact sixteenth-note subdivisions (thirty-seconds for doubled hats) of the same clock, with no timing jitter or triplets.

Long performances with a drummer add one muted three-tap snare pickup before the second rhythmic stretch. The taps occupy the last one-and-a-half beats, rise gently in level, and finish half a beat before the entry. Short performances and ordinary chord changes receive no pickup.

The hats alternate fuller phrases with quieter eight-bar passages on beats two and four. In Long, the drummer varies a few bars between 48% and 76% of the way from the second groove’s entrance to the start of the fade. A short open offbeat closes on the next sixteenth. A three-stroke closed figure leans on its middle note and falls away. The seed chooses which comes first in each eight-bar phrase. Only whole bars qualify, and the drummer skips an open figure that would land on the snare.

The middle of the second groove varies the hat pattern. Both hat sounds and their echoes stay at 70% of their earlier level. The ride remains silent.

The muted kick settles at **42 Hz** through a flat **160 Hz** low-pass. Its upper body harmonics are reduced, and a separate damper fades the sustained body out within **300 ms**. The independent **12 ms** attack retains its level and shape, so the pulse stays defined while the body is quieter, darker and shorter. Its existing **6 dB** dry lift remains. Hats gain **14 dB** on their dry path, a brief **6 ms** body shoulder and a small seeded noise component alongside the six-oscillator metallic bank; their high-pass opens to **5.5 kHz**. The shared kit compressor is removed for new performances so the kick does not duck the hat attacks. Gentle saturation still rounds the combined kit peaks.

Eight alternating hat echoes retain their dotted-eighth timing and 38% feedback-equivalent decay. They branch before the new dry gains, making the immediate hits more prominent relative to their echoes. The drummer's **0–100%** level controls the whole kit and echoes together over a **20 ms** ramp. Without a drummer, the pitched ensemble continues alone.

Formats 59–61 use a fixed 4.2 kHz low-pass on the 25-second spectral room return. Formats 41–58 keep the drum-responsive wet filter.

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
