# Open Modular

**v0.1.0 · Development release**

*Generative bell music by Aaron Koppel / Stereo Images.*

**[Public player](https://stereo-images.github.io/open_modular/)**

## Melody and choir experiment

This branch adds an **Arrangement** menu to the desktop player. Run this branch locally to hear the experiment. The public player follows main.

| Arrangement | What to listen for | Score format |
| --- | --- | --- |
| Original | The original bell line over the shared groove | 68 |
| Melody | The bell leaves a phrase unfinished and supplies the missing note later | 68 |
| Melody + choir | A sustained voice takes the same note and opens from “oh” to “ah” as the harmony moves beneath it | 68 |
| **Melody + choir + cathedral saw (dotted delay)** | Two quiet echoes follow each saw attack. Short brings back the same six bell notes three times. | 73 |
| Melody + choir + soft saw | The earlier line with a softer attack | 69 |
| Melody + choir + organ arpeggio | The same earlier line with the organ registration | 69 |

Choose the arrangement in the window where you press **Play**. Every new Play draws fresh seeds. For an exact comparison, use saved scores from the same ensemble recipe. Older pulse scores and recipes still play as written.

Both lengths keep their free opening. The planner reads its intervals and rhythm, looks for a shared pitch between two later chords and shapes one line across the changing harmony. In Short, the voice answers in the open space after the groove. In Long, an organ briefly takes on a vowel color in the open space. The main answer waits until the second groove has settled. A second player can join the held note briefly. The closing reply belongs to the bell. With no drummer, the harmonic clock still leads the exchange.

The voice comes from a synthesized vowel source. Overlapping 120–250 ms grains move through the source slowly, aligned to whole pitch periods. The shared mixer identifies the singing player as **Voice**. Its Solo and Mute controls cover the dry sound and room send. The browser generates the voice locally from the score.

All arrangements use the same second-half hi-hat pattern when a drummer joins. The pattern comes from [the earlier percussion study](https://github.com/Stereo-Images/open_modular/pull/19). The original Open player remains independent.

### The arpeggio

**Melody + choir + cathedral saw (dotted delay)** is the default on this branch. In either length, use **Solo** or **Mute** on the **Arpeggio** row to hear how the line fits the same performance. The saw has its own random stream. Long keeps the complete spectral arrangement. Short uses the following form.

### The Short refrain

Four bells in free time supply the melody for an eight-bar refrain. The lead draws six pitches from this opening and adjusts them to the chosen harmony. Two bars on each chord give the bell time to ring. The first and third chords split their eight beats into groups of three and five. Each of the other two receives one longer bell.

| Bars after the free opening | What happens |
| --- | --- |
| 1–8 | The saw answers the bell half a beat later. The drums enter in bar 5. |
| 9–24 | The saw rests through the gradual change in kick and hi-hat speeds. |
| 25–32 | The six bells return at the same pitches and spacing. Extra sixteenth notes lead into the second half of the phrase. |
| 33–40 | The saw drops out and the open hats come forward. |
| 41–48 | A single voice holds a pitch as the chords change. |
| 49–56 | The refrain returns without drums. Three high saw notes answer the bells. |

### The spectral saw

In Long, the saw listens for a recent bell note that fits the current chord. It can echo that pitch in another octave or wait for the next bell. A high accent and three lower notes introduce the rhythm. The upper line follows the opening bells and traces their contour backwards after the voice. Eighth notes sit with the hats and sixteenth-note pickups fall slightly late. A note shared by two chords can ring across the change.

The runs thin to four attacks, then two, then one when the phrase is long enough. The last note anticipates a nearby bell or the sung vowel when their pitch fits the harmony. New performances use the `dotted-study` recipe. Saved `spectral-study` recipes retain the previous Short form and the saw without the rhythmic delay in format 71. Earlier `arch-study` and `cathedral-study` recipes keep their original sound and phrasing in format 70.

One sawtooth stays at the written pitch. It reaches full level in 4 ms on the short notes and 6 ms on the longer upper notes. Two low-pass filters soften the edge. The high shelf at 1.85 kHz now adds 4.8 dB, up from 2.3 dB. The short replies get an extra 3.8 dB on the dry path so their rhythm comes through.

A parallel path mixes the saw's upper harmonics with a little noise generated from each note's seed. A 3.6 kHz high-pass feeds a broad band centered on a harmonic near 7 kHz. The center falls by 28% over the note. The noise rises over 38 ms on sustained notes and 17 ms on short replies, which receive half as much noise. Both paths share the note envelope, pan, room send and mixer controls. The hiss stops with the note and the room decays naturally.

A 215 Hz high-pass keeps bass out of the reverb send. The send has 35 ms of extra pre-delay and feeds the existing 25-second room. Two quiet reflections arrive on opposite sides at 55 and 87 ms. The dotted delay takes the same high-passed attack, including its breath, before the reverb. The first tap comes from the right after three sixteenths. The second comes from the left after another three sixteenths. Low-pass filters at 3.35 and 1.9 kHz soften the repeats. Both go to the saw’s dry channel, so the cathedral tail stays clear and Mute silences the echoes too. Each note stores its local tempo, even without a drummer.

In Long a brief phrase can answer an early bell. The main line waits through the sixteen-bar change and four bars of the new groove. It leaves room for the sung entrance, then returns. During the long rest after the reply, a nearby bell can prompt a two-note reminder. The last passage puts the opening figure back together. Long keeps the free opening and coda clear. This part also works without drums.

For Luminous seed 42 at 121 Hz with four players (81, 217, 353, 489) and drummer 91, listen to the four notes at **2:05** and **6:31** in Long. The saw settles on 242 Hz at **6:58**. The voice takes that pitch at **7:05**. Two notes at **8:05** hint at the full figure that returns at **8:28**. In Short the saw answers at **0:08**, **0:55** and **1:43**. Other seeds follow their own opening contours, harmony and timing.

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

The cathedral saw with dotted delay uses **score format 73**. Soft saw and organ arpeggios retain **69**, and the three arrangements without arpeggios retain **68**. Saved pulse and singing scores retain their earlier drum parts. The public project version remains **v0.1.0**. The opening has its own clock before the metered study. Four melodic windows give the full voicing. Smaller groups keep the melody with fewer supporting voices.

Each Long opening takes six to twelve gestures from the earlier four-part bell and organ generator. The ensemble seed determines the melodic line, supporting harmony and intervals between attacks. A separate draw can thin one later gesture to bell and organ alone. Some phrases finish before that happens.

Short scales the durations to 40%, with a minimum of 0.8 seconds per gesture, and trims whole gestures to fit 17 seconds. The dotted-delay arrangement keeps the first four of these gestures. Save the ensemble score to recall a performance with its original player sounds.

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

After the opening, chord lengths follow the beat grid. In the dotted-delay arrangement, Short settles into two bars per chord. In Original, Short gives each chord one to three bell attacks and Long gives it three to six. Later recollections fit the opening figure to the current harmony.

The opening stays clear of the rhythmic filter sweep, which enters later with the drums.

## Bell swell in the groove

The groove still exposes the lead for about eight bars in Long or four in Short. Bass and organ entries pause while the tails decay.

The low-pass opens from 22% of the normal cutoff to full brightness on beats two and four, then closes over half a beat.

## Sixteen bars of changing pulse

Short starts with sparse offbeats and reserves sixteen bars of its single groove for the change. In the dotted-delay arrangement the change starts after four bars of drums.

Long leaves the last bar of each sixteen-bar phrase in the first groove free of new drum attacks. Bells, organ and echoes continue. The second groove establishes the beat for sixteen bars before the rates begin to change. Both lengths leave a small gap in the hats at eight-bar boundaries before the transition.

Over 64 beats, the kick rate falls continuously from full to half speed while the offbeat hat rate rises from full to double. The two lines move between grid points, completing 48 kicks and 96 hats. The hat strokes shorten as they accelerate. Harmony, snare, echo times and bell swells keep their clocks.

### Second-half open hi-hats

The drummer waits for both the end of the sixteen bars and the midpoint of the planned study, including time reserved for the room to decay. Until then the existing drum part plays unchanged. In Long the new pattern begins on a downbeat and gives way to the old part before recollection. Short fits a quieter, fading reply into the remaining whole beats before open space.

A closed hat marks the beat. A softer open hat answers halfway through the beat, then the next closed stroke cuts it short. Quiet swung sixteenths vary the phrase. Faster performances use fewer pickups, and strokes close to a snare soften. The final stroke is closed. Separate seeded draws keep the new hats independent of the other players.

With four melodic players (81, 217, 353, 489), drummer 91 and Luminous seed 42 at 121 Hz, listen around **6:23–8:51 in Long** and **1:14–1:26 in Short with dotted delay**. These times are measured from the start of the exported files. Other seeds choose their own timing.

## Percussion ending and subtle hat shading

Both durations let the final percussion passage dissolve beneath the pitched ensemble. Kicks thin to occasional downbeats and stop first. Snare punctuation ceases. Long reduces to two then one quiet hat strike per bar and leaves the final 4.5 seconds of its nominal drum window free. In Short the brief closing reply uses progressively softer strokes and the same darkening echoes. The original drum cutoff and final bell and organ tails stay in place.

The closing hat echoes gently darken from 8 kHz to 4.5 kHz while their gain fades to zero. The existing eight-repeat, 38% decay remains; no extra feedback or extra repeats are added. Elsewhere, one slow seeded 73-second cycle changes hat decay by at most ±3% and the hat low-pass cutoff by at most ±2%. Timing, pitches, chord pace and bell-swell automation are unchanged. Formats 58 onward store the shading and ending markers for matching playback and export; older scores retain their original sound.

## Drum windows and room motion

The optional drummer follows the reference's seeded **110–130 BPM** passages, with tempo fixed within each passage. Its 808-style kit establishes a dry foreground against the wet bells and organ. The kick establishes quarter notes during the active grooves. Across Long’s closing recollection, it thins to half notes, then occasional downbeats, then silence. Snare punctuation stops, and hats lose density and level as the coda approaches. Closed/open metallic hats retain a remembered four-bar motif, with offbeat pickups, brief sixteenth-note flurries and deliberate holes; at most six hats sound per bar before the transition, and up to twelve after it. Occasional snare punctuation stays sparse: at most one per eight bars, with an 88% offbeat preference. The open and closed eighth notes stay on the beat grid. Only the light sixteenth pickups in the restored pattern swing.

Long performances with a drummer add one muted three-tap snare pickup before the second rhythmic stretch. The taps occupy the last one-and-a-half beats, rise gently in level, and finish half a beat before the entry. Short performances and ordinary chord changes receive no pickup.

Both hat sounds and their echoes stay at 70% of their earlier level. The ride remains silent.

The muted kick settles at **42 Hz** through a flat **160 Hz** low-pass. Its upper body harmonics are reduced, and a separate damper fades the sustained body out within **300 ms**. The independent **12 ms** attack retains its level and shape, so the pulse stays defined while the body is quieter, darker and shorter. Its existing **6 dB** dry lift remains. Hats gain **14 dB** on their dry path, a brief **6 ms** body shoulder and a small seeded noise component alongside the six-oscillator metallic bank; their high-pass opens to **5.5 kHz**. The shared kit compressor is removed for new performances so the kick does not duck the hat attacks. Gentle saturation still rounds the combined kit peaks.

Eight alternating hat echoes retain their dotted-eighth timing and 38% feedback-equivalent decay. They branch before the new dry gains, making the immediate hits more prominent relative to their echoes. The drummer's **0–100%** level controls the whole kit and echoes together over a **20 ms** ramp. Without a drummer, the pitched ensemble continues alone.

Formats 59–61, 67–71 and 73 use a fixed 4.2 kHz low-pass on the 25-second spectral room return. Formats 41–58 keep the drum-responsive wet filter.

Dry hats retain the slow 40–80 second drift around 10 kHz with Q 0.65.

## Keeping a performance

Expand **Keep a performance** in a player to save the captured ensemble score, load a score, replay it, or export WAV. Full-performance generation uses the participating group and its drummer level, or the last group when stopped. Keep the **JSON**: a seed alone does not record live membership or level changes.

Exports are **44.1 kHz, 16-bit stereo WAV**. Rendering retains the complete room, trimming only final padding below −80 dBFS with at least two seconds beyond the dry notes and the last above-threshold sample. Interior gaps are never trimmed. Supported browsers schedule long exports in small batches and release finished voices. Browsers without offline suspension schedule the score upfront; long exports still require substantial memory.

The cathedral saw export pads the end of the fade to a 128-frame audio block, adding at most 127 silent frames. This keeps small variations in the reverb threshold from changing the file length on most replays.

Saved formats **1–18, 22–61 and 67–69** retain their historical planners and rendering, including the later four-bell experiments. [Format-38 notes](docs/harmonic-variation.md) and [format-39/40 notes](docs/dub-refinements.md) document those earlier experiments. The separate solo player retains its sound and generator.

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
