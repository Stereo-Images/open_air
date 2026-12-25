# Open Air

*Aaron Koppel / Stereo Images · v0.1.0*

**[Play Open Air](https://stereo-images.github.io/open_air/)** · [Bright · Short 42](https://stereo-images.github.io/open_air/?take=42) · [Studio](https://stereo-images.github.io/open_air/modular.html?room=open)

Open Air is a generative electronic quintet for bells, organ, bass, voice and drums. It plays ambient techno with microhouse flourishes. The browser writes and plays the music locally with the Web Audio API. The sung line uses short waveform cycles from Aaron Koppel’s voice.

The title recalls the open window of [*Open*](https://github.com/Stereo-Images/open), the breath behind the sung notes and Bach’s *Air*, an inspiration for the moving line over held chords.

In **Short**, a soft bell marks the first chord. The voice sings four notes, then answers with three. A two-note pickup leads into each chorus. Listen for the last vowel breaking into quick repeats just before the second chorus. When the opening chord returns, the kick falls into half-time and three voices sing together. The opening call returns slowly as the drums fall away.

**Long** gives the instruments more room. The kick slows as the hats speed up. Held notes carry the melody across chord changes.

## Listening

Choose **Character** and **Duration**, then press **Play**. One click starts the whole quintet. The home page prepares a fresh Bright Short performance each time you visit. Sound starts only when you press a playback button.

| Character | Harmonic route |
| --- | --- |
| Bright | Luminous |
| Cool | Cool Dorian |
| Bittersweet | Borrowed light |

**Short** lasts about 2–3 minutes. **Long** lasts about 10–15 minutes. Both use **Recorded ah + dotted delay** at a root tone of 121 Hz. Short has one half-time chorus. Long changes the pulse gradually.

- **Stop** and **Replay** keep the same performance.
- **Another take** starts a new performance with the same character and duration. Changing either setting prepares a new take and waits for Play.
- **Link to this take** contains the ensemble seed, the four melodic seeds, the drummer seed and the duration. Copy the link to share a take. For a permanent copy of its notes, use **Save score**. **Load score** opens a recorded ah score (Short 79 or Long 80) without starting playback. The studio also opens older formats.

### Five players & stems

The main window is **Bell**. Each other player can open in its own window. All five share one clock and audio output in Bell. Keep that window open. If pop-ups are blocked, all controls still work on the main page.

| Player | What its stem contains |
| --- | --- |
| Bell | The lead bell line |
| Organ | All organ notes together |
| Bass | The low part with gentle kick ducking and a 1 dB reduction in half-time |
| Voice | The sung line, its dotted delay and early reflections |
| Drums | Kick, hats and snare with drum bus processing, hat echoes and snare ambience |

**Solo** one or more parts, or **Mute** any player. Press again to clear a choice. The mix follows each instrument through rests and chord changes. Opening or closing a window normally leaves playback alone. Select **Play only instruments with open windows** to hear Bell plus whichever other players have windows open. The controls change monitoring only. A shared reverb tail can still ring after muting a part.

Use **Download stem** on a row or in its window. Each WAV is stereo **44.1 kHz, 24-bit PCM** at the original level, with the same start and end frame. Leading rests and the full room tail are retained. Renders are local, one file at a time. Long exports can take several minutes and substantial memory. A save link remains available if your browser blocks automatic downloads.

For a remix, import the five stems and **Shared room WAV** at the same start time, at unity gain with the stereo balance centered. The room is the shared wet return. Leave it out to use your own reverb. Keep **Full mix WAV** muted except when comparing. Separate Web Audio renders can differ slightly in rounding and processing.

### My voice (optional)

The built-in Voice uses Aaron Koppel’s seven recorded registers. Press **Play** to hear it. To try your own, open **Voice** or scroll below the five players.

1. **Upload voice** accepts one or more audio files your browser can decode, up to 15 MB and 15 seconds each. Hold a comfortable “ah” for 3–5 seconds in a quiet room. One recording covers the whole range. For more color, try a low, middle and high note. Use **Add recordings** for another batch.
2. **Auto-select** suggests steady takes at different pitches. When pitches are less than a semitone apart, selecting one replaces the other. Choose **Only** to audition one recording, or check several to blend them. The preview plays the four opening Voice notes in Short or up to three notes in Long with the written releases, early reflections and dotted echoes. It leaves out the shared room and adjusts the preview level for listening.
3. Choose **Use my voice**, then **Play** or **Replay**. **Another take** and all six Character and Duration combinations keep that voice. **Preview this take** updates the audition after a change. Stop playback before editing. **Restore default** clears all imported recordings and restores Aaron’s voice.

**Closer voice on held notes** is on by default for Bright, Cool and Bittersweet in Short. It works with both the built-in and uploaded voices. At the start of a held note the doubles, synthetic breath and reverb are quieter. The full room returns by 380 ms. For pitches outside your recordings’ range, the player also adjusts the upper harmonics of the nearest sample by up to 3 dB to keep some of your original vowel color. Fast articulations and Long retain their usual sound.

Stop playback to switch the setting and replay the same take. The setting affects listening, Voice previews, Voice and room stems, and the full mix. It stays in this tab. The score, chord changes, pulse and ending are identical in both settings.

The browser finds a stable pitched stretch, extracts eleven phase-aligned cycles and matches the instrument’s note levels. With multiple pitches it interpolates the vowel timbre between neighboring recordings on a log-frequency scale. Notes outside the range use the closest recording. The written pitches, harmony, timing, other players and random draws stay the same. Automatic selection estimates pitch stability and periodicity. Listen for background sounds and choose the take you prefer.

The file picker reads locally without microphone access or server upload. The cycle data stays in this tab until you reset, reload or leave. A failed import keeps the active voice. Saved scores and links reproduce the arrangement with the built-in voice in a fresh tab. Select your recordings again to use them there. **Voice**, **Shared room** and **Full mix** WAVs include the active voice. Treat those downloads as personal audio.

### Reproducing Bright · Short 42

[Open the performance](https://stereo-images.github.io/open_air/?take=42) and press **Play**. The compact link uses the audition roster (81, 217, 353, 489 and drummer 91 at full level). The standard Short planner draws Luminous for seed 42. The four-note call and three-note reply give seven vocal entries before the first kick at 18.068 seconds. The saved score contains 589 events, including the kit controls.

On playback and WAV export the quintet player arranges the chorus parts and closing phrase from that score. This applies to new and linked Short takes in all three characters and to matching scores loaded in the quintet player. The studio uses its own live arrangement. Choose **Full mix WAV** to keep the performance exactly as rendered.

Character selects among the ordinary planner’s harmonic routes. Four internal melodic streams supply the bell and organ voicing, with the bass and voice following the harmony. The same planner runs for linked and fresh takes. Choosing Bright and Short gives access to this music, but a new draw usually has different seeds. The ensemble number alone does not capture the entire group.

## Studio and named rooms

The [studio](https://stereo-images.github.io/open_air/modular.html?room=open) keeps the earlier independent-window player for changing the root, trying other arrangements, joining a performance and opening older scores. Use [the room launcher](https://stereo-images.github.io/open_air/?room=open) to open several studio windows, or use **Add a window** and **Add drummer** from a player. Use the same desktop browser, profile and site. Set `?room=name` for a separate ensemble on the same computer.

The studio can start with one window. For the full group use four melodic windows and one drummer. Up to eight melodic windows can join and take turns. Choose Short or Long per player. The window where you press **Play** sets the arrangement and root (110–200 Hz, default 121 Hz), and sends the audio to the speakers. Closing a supporting window removes future entries while its scheduled sounds finish. **Stop** ends the group.

In the studio, Solo and Mute follow an individual player through changes of role. To hear one organ note, find **Organ** and its frequency and press **Solo** on that row. **Reset mix** and **Stop** clear the studio’s monitor choices. Use the main quintet page to control the complete organ part or download stems.

## Studio arrangements

The window where you press **Play** sets the arrangement for the room. The number in a saved score tells the player how to reproduce the arrangement.

| Arrangement | What to listen for | Score format |
| --- | --- | --- |
| **Recorded ah + dotted delay** (default) | A single sung line follows the chord changes. The open vowel carries through the last note before the beat. | Short 79, Long 80 |
| Layered ah + dotted delay | On selected held notes, one of the three voices enters a sixteenth note late on a chord tone. | Short 77, Long 78 |
| Vocal ah + dotted delay | Three synthesized voices sing the cathedral melody in unison. The vowel stays open through the quick replies. | Short 75, Long 76 |
| Cathedral saw + dotted delay | Short brings back a four-note chorus in half-time when the opening chord returns. Long connects its runs with held notes and keeps the choir and changing pulse. | Short 73, Long 74 |
| Original | The original bell line over the shared groove | 68 |
| Melody | The bell leaves a phrase unfinished and supplies the missing note later | 68 |
| Melody + choir | A sustained voice takes the same note and opens from “oh” to “ah” as the harmony moves beneath it | 68 |
| Melody + choir + soft saw | The earlier line with a softer attack | 69 |
| Melody + choir + organ arpeggio | The same earlier line with the organ registration | 69 |

Each new performance draws fresh seeds. To compare arrangements with the same melody and timing, generate both scores from the same ensemble recipe.

The three earlier choir arrangements keep their free opening. The planner reads its intervals and rhythm, looks for a shared pitch between two later chords and shapes one line across the changing harmony. In the three Short arrangements with choir, the voice answers in the open space after the groove. In Long, an organ briefly takes on a vowel color in the open space. The main answer waits until the second groove has settled. A second player can join the held note briefly. The closing reply belongs to the bell. With no drummer, the harmonic clock still leads the exchange.

The sustained choir passage uses a synthesized vowel source. Overlapping 120–250 ms grains move through the source slowly, aligned to whole pitch periods. During this passage the player’s part reads **Voice**. Its Solo and Mute controls cover the dry sound and room send. The browser generates the voice locally from the score.

The open hats in the second half of Long and in Short’s half-time chorus come from [the earlier percussion study](https://github.com/Stereo-Images/open_air/pull/19). The original [Open](https://github.com/Stereo-Images/open) player and its two-track EP remain separate from Open Air.

### The arpeggio

In either length, use **Solo** or **Mute** on the **Voice** row to hear how the sung line fits the piece. With a saw or organ, the same row reads **Arpeggio**. The arpeggio has its own random stream.

The default **Recorded ah + dotted delay** uses seven registers of the processed “ah”. Each holds a series of single cycles from the vowel. The browser follows the attack once and moves between the last two cycles during a hold. Two quiet layers follow the same pitch. A little breath comes through at the attack. In Short, the opening harmony comes from the overlapping notes of this one melody. The player needs neither microphone access nor a backing track.

Choose **Vocal ah + dotted delay** for synthetic unison singing or **Cathedral saw + dotted delay** for a filtered saw. For the same seeds, these share the recorded voice’s chords and drum patterns. The recorded voice has its own seven-note opening in Short. The studio melodies match from the first verse onward. The extended opening releases apply only to the voices. The voices share the cathedral reflections, reverb and dotted delays. Long keeps its separate sustained choir passage.

Three synthesized voices use slightly different breath, vowel resonances and timing. The central voice fades in over 22 ms on short notes and 44 ms on sustained notes. In unison, the other two voices join within 5 ms of the central voice. Each note starts on the open “ah” vowel and keeps it through the release. The envelope articulates the line without an added click. The **Voice** controls cover all three singers. Unison scores use formats 75 and 76. Saved scores in formats 73 and 74 keep their saw sound.

The optional **Layered ah + dotted delay** adds a second pitch to the melody. On selected held notes the right-hand singer enters a sixteenth note later, taking a second pitch from the current chord. The part favors nearby thirds and stays on pitches shared by any chords that change during the note. The other two voices keep the original lead. The short replies stay in unison with slightly less direct sound, leaving room for the hats.

In Short the harmony appears occasionally in the introduction and verses, fills out on the repeated choruses and returns to unison at the end. In Long it follows the longer notes within the phrase and leaves the independent choir passage intact. The mixer groups all three singers under **Voice**. Layered scores store the harmony pitch with the lead where needed, in formats 77 and 78.

### Short with voice or cathedral saw

The three “ah” arrangements and the cathedral saw share a 56-bar form. With fewer players the inner voices thin out. The timing stays the same with the drummer off.

The opening melody shapes a verse and a four-note chorus. Each chorus repeats the same tune twice. The pitches belong to both the first chorus chord and the final chord, so the bass can change under a familiar melody. The longer notes carry the tune. Quick, lower notes answer them. A soft bell marks the top of each new chord while the organ and bass sustain. The bell, organ and a softer bass have two bars to themselves. In the synthetic voice and saw arrangements, a three-note call gets a four-note reply.

In **Recorded ah**, every Short performance opens with the same four-note gesture. The voice dips a semitone, rises a minor third and climbs a whole tone. The first gap is slightly longer than the next two (8, 7 and 7 sixteenth-note triplets). The vowels overlap, leaving a chord that fades into the three-note reply.

The Character sets the starting pitch. Bright and Bittersweet begin on the root and reach the major third. Cool starts on the minor seventh, dips to the Dorian sixth and climbs through the root to the ninth. The reply settles on the root for Bright and Cool. Bittersweet lands on the ninth, a note shared with the next chord.

The phrase works with the built-in voice and with a voice the listener supplies. Before their overlapping releases, the seven notes last **2, 1, 1, 2, 1, 2 and 4 beats**. Extra sustain comes from the time each vowel would otherwise spend fading. The first six notes in the synthetic and saw arrangements keep their quarter-note lengths. All four versions hold the last note for a bar on a pitch shared by the introduction and first verse, so the dotted echoes carry across the chord change. The bell stays within the chord. The separate sustained choir passage is reserved for Long in these arrangements.

The tempo stays fixed throughout. With a drummer, the last chord brings the only half-time passage. The kick lands on beats one and three. The snare and its pickups drop out for all six bars. Closed hats mark each beat, open hats answer on the offbeats and occasional swung sixteenths cut the openings short. The last open hat rings freely into the two-bar release. The melody and its dotted echoes keep their pace. Each column below gives the length of a single chord in bars.

| Route | 8 | 4 | 4 | 8 | 8 | 8 | 4 | 4 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Luminous | Imaj9 | ii7 | IVsus2 | vi9 | iii7 | vi9 | IVmaj9 | V9sus4 | Imaj9 |
| Cool Dorian | i9 | IV6 | v9 | ♭IIImaj9 | ♭VIImaj9 | ♭IIImaj9 | IV6 | v9 | i9 |
| Borrowed light | Imaj9 | iii7 | ♭VIImaj9 | IVmaj9 | vi9 | IVmaj9 | ♭VIImaj9 | Isus2 | Imaj9 |

| Bars | Section | What to listen for in Luminous, seed 42 at 121 Hz |
| --- | --- | --- |
| 1–8 | Introduction | At **0:02** the bell sounds over Imaj9. Between **0:06.4** and **0:08.2** the voice sings 242, 228, 272 and 305 Hz. The fourth note recalls the opening bell. At **0:13.4** it answers with 242, 228 and 242 Hz. The last note holds from **0:16.1** until the first kick at **0:18.1**. |
| 9–16 | Verse 1 | At **0:18** the change to ii7 brings in a quarter-note kick and offbeat hats. The beat stays at 121 BPM. At **0:33** the voice picks up two notes from the opening call. |
| 17–24 | Chorus 1 | At **0:34** the full tune comes in over vi9. A single voice sings 305, 242, 228 and 242 Hz. The bass jumps an octave on the offbeat and returns low just before the next bar. |
| 25–32 | Verse 2 | At **0:50** the bass moves to iii7 and the voice reverses the order of its verse notes. |
| 33–40 | Chorus 2 | At **1:05** the second pickup note repeats in two short slices. At **1:06** a lower voice joins the held notes over vi9. |
| 41–48 | Bridge | At **1:22** the hook drops out. The bass moves to IV. At **1:29** the drums soften under four bars of V9sus4. The last pickup leaves a beat of room sound before the downbeat. |
| 49–54 | Final chorus | At **1:37** the suspended chord resolves to the opening major ninth. A third voice joins the sustained notes. The bass leaves more space under six bars of half-time kick and hi-hats. The last open hat at **1:48.56** rings out by itself in the kit. |
| 55–56 | Release | At **1:49** the kit drops out. The four-note opening call returns with 45% more time between notes. Its final vowel trails into the room. |

The route, tempo, pitches and timbres come from the seed and the players. The four players in this example use seeds 81, 217, 353 and 489, with drummer 91. New Short performances with the sung line or cathedral saw use the `arrival-study` recipe with `sevenNoteIntro`, `quarterNotes`, `openFinalHats` and `ringFinalHat` enabled. Vocal arrangements also use `vocalReleases`. Recorded ah sets `vocalOpening` to `hummed-b`. Earlier `ninth-seventh` and `sustained` recipes keep the original three-note opening and four-note answer. Saved score files retain all written notes. Seed links play the current arrangement. Recipes without this setting retain their original melody and durations. New Short recipes set `snareFreeTurn` to leave out the snare during the change. Older recipes keep the original snare part. Earlier recipes keep their original opening and final hats when the corresponding flags are absent. Saved `arc-study` recipes keep the early saw entry and drumless final chorus. Existing `dotted-study` Short recipes retain their free opening, two-bar changes, choir and changing pulse.

### Long with voice or cathedral saw

In Long, a brief figure can answer an early bell. The main line waits through the sixteen-bar change and four bars of the new groove. Eighth notes sit with the hats and sixteenth-note pickups fall slightly late. The arpeggio leaves the sustained choir passage clear.

The fast figure can thin into a slower melody while the supporting chord holds. Each phrase looks ahead to a change of harmony, an answering bell or the sung entrance. A note shared by the chords can linger across the change. The arpeggio releases before the choir or an incompatible chord. When the line resumes, it uses its last pitch again if possible, or the nearest available chord tone. The long silences remain part of the form.

These Long arrangements use the `connected-study` recipe. The recorded voice uses format 80, layered voices use 78, synthetic unison voices use 76 and the saw uses 74. A held note can last up to 5.5 seconds. The limit on short notes is still 1.25 seconds. Earlier `dotted-study` recipes retain their original timing and two-note reminder in format 73. Saved `spectral-study` recipes keep format 71 without the rhythmic delay. Earlier `arch-study` and `cathedral-study` recipes keep their sound and phrasing in format 70.

### The spectral saw

One sawtooth stays at the written pitch. It reaches full level in 4 ms on the short notes and 6 ms on the longer upper notes. Two low-pass filters soften the edge. The high shelf at 1.85 kHz now adds 4.8 dB, up from 2.3 dB. The short replies get an extra 3.8 dB on the dry path so their rhythm comes through.

A parallel path mixes the saw's upper harmonics with a little noise generated from each note's seed. A 3.6 kHz high-pass feeds a broad band centered on a harmonic near 7 kHz. The center falls by 28% over the note. The noise rises over 38 ms on sustained notes and 17 ms on short replies, which receive half as much noise. Both paths share the note envelope, pan, room send and mixer controls. The hiss stops with the note and the room decays naturally.

A 215 Hz high-pass keeps bass out of the reverb send. The send has 35 ms of extra pre-delay and feeds the existing 25-second room. Two quiet reflections arrive on opposite sides at 55 and 87 ms. The dotted delay takes the same high-passed attack, including its breath, before the reverb. The first tap comes from the right after three sixteenths. The second comes from the left after another three sixteenths. Low-pass filters at 3.35 and 1.9 kHz soften the repeats. Both go to the saw’s dry channel, so the cathedral tail stays clear and Mute silences the echoes too. Each note stores its local tempo, even without a drummer.

In Long with the cathedral saw and the same Luminous seeds, the note that rings at **2:07** returns at **6:31**. At **7:02** the saw settles on 242 Hz. The voice takes that pitch at **7:05** and the saw picks it up again at **7:23**. At **7:46** the fast run opens into a slower melody over Imaj9. The last note rings through the change to ii7 at **8:08**. Listen for the same pitch when the saw comes back at **8:26**. The final note crosses into vi9 at **8:45**.

## Opening phrases

Short with any “ah” arrangement or cathedral saw starts in meter. Other openings have their own clock before the metered study. Four melodic windows give the full voicing. Smaller groups keep the melody with fewer supporting voices.

Each Long opening takes six to twelve gestures from the earlier four-part bell and organ generator. The ensemble seed determines the melodic line, supporting harmony and intervals between attacks. A separate draw can thin one later gesture to bell and organ alone. Some phrases finish before that happens.

In the other arrangements, Short scales the durations to 40%, with a minimum of 0.8 seconds per gesture, and trims whole gestures to fit 17 seconds. Save the ensemble score to recall a performance with its original player sounds.

The bell keeps one harmonic profile throughout the study. Its two carriers sit about 1.2 cents either side of the written pitch, with a 2:1 FM ratio, a base modulation index of 0.85 and a 72/28 balance. Bells use the pitch-relative filter, per-strike FM curves, 5 ms attack and the original room send except for the softer chord attacks in Short with voice or cathedral saw. Organ voices keep their 0.18–0.4 second attack, 0.45 second release, slow flange, filter movement and 30% send throughout. The closing fade remains. Earlier scores keep their own rendering paths.

**Short lasts about 2–3 minutes; Long lasts 10–15 minutes, including the room decay.** New windows share the original study clock. Short with voice or cathedral saw has eight bars of introduction, forty bars of steady groove, six bars of half-time drums and two closing bars without drums. The earlier Short arrangements add an open space after the groove. Long moves from opening to first groove, open space, main groove, recollection and coda. Its main groove continues into recollection on the same clock, thinning toward the ending instead of restarting after another long dropout.

New performances choose roughly equally among three harmonic climates. The following four-chord cycles and percussion changes describe Long and the other Short arrangements. For the default Short, see [Short with voice or cathedral saw](#short-with-voice-or-cathedral-saw). The examples use C for readability. The root control sets the actual tuning.

| Route | Chord sequence | Example in C |
| --- | --- | --- |
| Luminous | Imaj9 → ii7 → IVsus2 → vi9 | Cmaj9 → Dm7 → Fsus2 → Am9 |
| Cool Dorian | i9 → IV6 → v9 → isus2 | Cm9 → F6 → Gm9 → Csus2 |
| Borrowed light | Imaj9 → iii7 → bVIImaj9 → Isus2 | Cmaj9 → Em7 → B♭maj9 → Csus2 |

The luminous route retains the earlier I–ii–IV–vi direction. Dorian uses a minor tonic, major IV and minor v; Borrowed light introduces one B♭-major color before returning through the suspended tonic. No route modulates or substitutes a different progression in later sections.

The four slots alternate richer and sparser voicings. A sus2 slot has at most one organ voice beneath the bell, with no third or seventh added; bass can continue underneath. Rich slots vary between two and three organ voices as passes return, within the available pitch classes and register. Organ voicings omit the chord root and use the reference’s economical voice leading; thirds, sevenths and ninths emerge from those shells instead of forcing a ninth into every full voicing. Seventh chords naturally use fewer voices than ninth chords. The bass supplies the root or a planned inversion, and the lead can use the root melodically. Bass establishes the roots on the first pass, then occasionally uses a fifth or third in the same chord, held through that harmonic span; the borrowed chord keeps its root.

After the opening, chord lengths follow the beat grid. In Original, Short gives each chord one to three bell attacks and Long gives it three to six. Later recollections fit the opening figure to the current harmony.

The opening stays clear of the rhythmic filter sweep, which enters later with the drums.

## Bell swell in the groove

The groove exposes the lead for about eight bars in Long or four in the earlier Short arrangements. Bass and organ entries pause while the tails decay.

The low-pass opens from 22% of the normal cutoff to full brightness on beats two and four, then closes over half a beat.

## Sixteen bars of changing pulse

Short with voice or cathedral saw keeps a constant tempo and switches to half-time drums on the final chord. The earlier Short arrangements start with sparse offbeats and reserve sixteen bars of the groove for the change.

Long leaves the last bar of each sixteen-bar phrase in the first groove free of new drum attacks. Bells, organ and echoes continue. The second groove establishes the beat for sixteen bars before the rates begin to change. Both lengths leave a small gap in the hats at eight-bar boundaries before the transition.

Over 64 beats, the kick rate falls continuously from full to half speed while the offbeat hat rate rises from full to double. The two lines move between grid points, completing 48 kicks and 96 hats. The hat strokes shorten as they accelerate. The snare rests during this change in Short. Long keeps its snare part. Harmony, echo times and bell swells keep their clocks.

### Second-half open hi-hats

In the 56-bar Short form, the opening chord returns at bar 49. The slower kick leaves space for Long’s alternating hats over the next six bars. The hats keep the original tempo and follow the kit fade. The final offbeat rings for one beat (up to half a second). Both the quiet pickup and the foot closure drop out after that hit.

In Long and the earlier Short forms, the drummer waits for both the end of the sixteen bars and the midpoint of the planned study, including time reserved for the room to decay. Until then the existing drum part plays unchanged. In Long the new pattern begins on a downbeat and gives way to the old part before recollection. Short fits a quieter, fading reply into the remaining whole beats before open space.

A closed hat marks the beat. A softer open hat answers halfway through the beat, then the next closed stroke cuts it short. Quiet swung sixteenths vary the phrase. Faster performances use fewer pickups, and strokes close to a snare soften. Long and the earlier Short forms end this pattern with a closed stroke. Separate seeded draws keep the new hats independent of the other players.

With four melodic players (81, 217, 353, 489), drummer 91 and Luminous seed 42 at 121 Hz, listen around **6:23–8:51 in Long**. These times are measured from the start of the exported files. Other seeds choose their own timing.

## Percussion ending and subtle hat shading

In Long and the earlier Short arrangements the final percussion passage dissolves beneath the pitched ensemble. Kicks thin to occasional downbeats and stop first. Snare punctuation ceases. Long reduces to two then one quiet hat strike per bar and leaves the final 4.5 seconds of its nominal drum window free. In Short the brief closing reply uses progressively softer strokes and the same darkening echoes. The original drum cutoff and final bell and organ tails stay in place.

The closing hat echoes gently darken from 8 kHz to 4.5 kHz while their gain fades to zero. The existing eight-repeat, 38% decay remains; no extra feedback or extra repeats are added. Elsewhere, one slow seeded 73-second cycle changes hat decay by at most ±3% and the hat low-pass cutoff by at most ±2%. Timing, pitches, chord pace and bell-swell automation are unchanged. Formats 58 onward store the shading and ending markers for matching playback and export; older scores retain their original sound.

## Drum windows and room motion

The optional drummer follows the reference's seeded **110–130 BPM** passages, with tempo fixed within each passage. Its 808-style kit establishes a dry foreground against the wet bells and organ. The kick establishes quarter notes during the active grooves. Across Long’s closing recollection, it thins to half notes, then occasional downbeats, then silence. Snare punctuation stops, and hats lose density and level as the coda approaches. Closed/open metallic hats retain a remembered four-bar motif, with offbeat pickups, brief sixteenth-note flurries and deliberate holes; at most six hats sound per bar before the transition, and up to twelve after it. Outside the 56-bar Short arrangements, the sparse snare pattern allows at most one accent per eight bars with an 88% offbeat preference. In the final chorus of those Short arrangements the snare marks beat three of each half-time bar. The open and closed eighth notes stay on the beat grid. Only the light sixteenth pickups in the restored pattern swing.

Long performances with a drummer add one muted three-tap snare pickup before the second rhythmic stretch. The taps occupy the last one-and-a-half beats, rise gently in level, and finish half a beat before the entry. Short performances and ordinary chord changes receive no pickup.

Both hat sounds and their echoes stay at 70% of their earlier level. The ride remains silent.

The muted kick settles at **42 Hz** through a flat **160 Hz** low-pass. Its upper body harmonics are reduced, and a separate damper fades the sustained body out within **300 ms**. The independent **12 ms** attack retains its level and shape, so the pulse stays defined while the body is quieter, darker and shorter. Its existing **6 dB** dry lift remains. Hats gain **14 dB** on their dry path, a brief **6 ms** body shoulder and a small seeded noise component alongside the six-oscillator metallic bank. Their high-pass opens to **5.5 kHz**.

### Drum bus and bass

In new Short and Long performances, the kick, snare, open and closed hats and all hat echoes share one stereo drum bus. After the existing gentle saturation, a **1.35:1** compressor softens the body of the louder hits. It has a **−28 dBFS** threshold, a **4 dB** soft knee and a maximum reduction of **0.75 dB**. Both channels follow the same envelope. There is no lookahead or makeup gain, and the drummer’s maximum level and master gain stay the same.

During half-time the direct bass sits **1 dB lower**. In [Bright Short 42](https://stereo-images.github.io/open_air/?take=42) that is the six-bar final chorus, from **1:37.41 to 1:49.31**. In Long the bass stays at its original level through the sixteen-bar slowdown. The reduction begins when the kick settles on beats one and three and ends when that pattern breaks up. The drummer sets the timing for each performance. A 20 ms fade at each boundary keeps sustained notes smooth, with no gain change between consecutive bars. The shared room send stays at its previous level.

The kick alone briefly lowers the bass by up to **0.9 dB**. The dip follows the kick’s actual level and decay. It affects the bass and its send to the room. Notes already hanging in the reverb keep ringing. Muting the drummer, turning the drums down to zero or soloing the bass leaves the bass unducked.

A low, falling drum tone and a sharper wire sound reinforce the snare just after the stick attack. Only the wires feed a short stereo room with a 19 ms pre-delay. The return sits 17 dB down, with a shorter, quieter response on ghost notes and pickups. Both paths go through the drum bus and follow its mute and level controls.

Live play, replay and WAV export use the same processing. New scores and full-performance recipes carry `drumMix: 2`. New recipes also carry `halfTimeBass: true`. A matching marker on the first kick of each half-time bar controls the same bass fader during playback and stem export. Previously saved scores and recipes without these markers retain their original bass balance. Revision 1 keeps the earlier snare with the same compression and bass ducking. Files without a mix revision keep the original signal path.

Eight alternating hat echoes retain their dotted-eighth timing and 38% feedback-equivalent decay. They branch before the new dry gains, making the immediate hits more prominent relative to their echoes. The drummer's **0–100%** level controls the whole kit and echoes together over a **20 ms** ramp. Without a drummer, the pitched ensemble continues alone.

Formats 59–61, 67–71 and 73–80 use a fixed 4.2 kHz low-pass on the 25-second spectral room return. Formats 41–58 keep the drum-responsive wet filter.

Dry hats retain the slow 40–80 second drift around 10 kHz with Q 0.65.

## Keeping a studio performance

Expand **Keep a performance** in a player to save the captured ensemble score, load a score, replay it, or export WAV. Full-performance generation uses the participating group and its drummer level, or the last group when stopped. Keep the **JSON** to preserve live membership and level changes. New score and WAV filenames start with `open-air-`. The internal score identifier remains `open-modular` so older files still load.

Studio exports are **44.1 kHz, 16-bit stereo WAV**. The quintet page uses full-length 24-bit WAVs for stems and the reference mix. The studio retains the complete room, trimming only final padding below −80 dBFS with at least two seconds beyond the dry notes and the last above-threshold sample. Interior gaps are never trimmed. Supported browsers schedule long exports in small batches and release finished voices. Browsers without offline suspension schedule the score upfront; long exports still require substantial memory.

In the studio, vocal and cathedral saw exports pad the end of the fade to a 128-frame audio block, adding at most 127 silent frames. This keeps small variations in the reverb threshold from changing the file length on most replays.

Saved formats **1–18, 22–61, 67–71 and 73–78** retain their historical planners and rendering, including the later four-bell experiments. [Format-38 notes](docs/harmonic-variation.md) and [format-39/40 notes](docs/dub-refinements.md) document those earlier experiments. The separate solo player retains its sound and generator.

## Running locally

```sh
git clone https://github.com/Stereo-Images/open_air.git
cd open_air
node tests/serve.cjs
```

Open [http://127.0.0.1:4173/](http://127.0.0.1:4173/). Opening the HTML directly as a file is insufficient.

The instrument uses the Web Audio API and has no runtime dependencies. Run the following commands for development checks.

```sh
npm ci --ignore-scripts
npm test
npx playwright install --with-deps --only-shell chromium firefox webkit
npm run test:browser
```

See [the testing notes](tests/README.md) for coverage and rendering tolerances. Automated checks verify scheduling and audio properties. Listening determines whether the density and phrasing work musically.

## Origins and license

The starting point was the November 6, 2026 modular revision of Open, [b6e6aca](https://github.com/Stereo-Images/open/commit/b6e6acafdf3dfd01612954d8f92e1f6c99583326). This repository develops that instrument independently.

[MIT License](LICENSE). Copyright (c) 2026 Aaron Koppel.
