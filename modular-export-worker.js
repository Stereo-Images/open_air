/* Compose away from the live coordinator and audio/UI threads. */
"use strict";
importScripts("modular-core.js?v=air-104");
self.onmessage = ({ data }) => {
  try {
    // Historical handoffs reserve a closing minute; blocks reserve the final room tail.
    const legacy = data.planner === "handoff";
    const leadOrgan = data.planner === "lead-organ";
    const scaleLead = data.planner === "scale-lead-organ";
    const connected = data.planner === "connected-study";
    const arrival = data.planner === "arrival-study";
    const arc = arrival || data.planner === "arc-study";
    const dotted = arc || connected || data.planner === "dotted-study";
    const spectral = dotted || data.planner === "spectral-study";
    const arch = spectral || data.planner === "arch-study";
    const cathedral = arch || data.planner === "cathedral-study";
    const arpeggio = cathedral || data.planner === "arpeggio-study";
    const openHats = arpeggio || data.planner === "open-hat-study";
    const singing = openHats || data.planner === "singing-study";
    const pulse = singing || data.planner === "pulse-study";
    const free = pulse || data.planner === "free-study";
    const opening = free || data.planner === 'opening-study';
    const residue = opening || data.planner === 'residue-study';
    const rhythmShift = data.planner === 'rhythm-shift-study';
    const bellSwell = data.planner === 'bell-swell-study';
    const hatVariation = data.planner === 'hat-variation-study';
    const pickup = data.planner === 'pickup-study';
    const bloom = data.planner === 'bloom-study';
    const quietHat = data.planner === 'quiet-hat-study';
    const noRide = data.planner === 'no-ride-study';
    const gentleBell = data.planner === 'gentle-bell-study';
    const referenceVoicing = data.planner === 'reference-voicing-study';
    const warmArc = data.planner === 'warm-arc-study';
    const climate = data.planner === 'climate-study';
    const muted = data.planner === 'muted-kick-study';
    const foreground = data.planner === 'foreground-study';
    const warm = data.planner === 'warm-study';
    const reference = data.planner === 'reference-ensemble';
    const moving = data.planner === "moving-dub-ensemble";
    const dub = data.planner === "dub-ensemble";
    const harmonic = data.planner === "harmonic-ensemble";
    const structured = data.planner === "structured-ensemble";
    const separate = data.planner === "separate-drummer";
    const faster = data.planner === "faster-808-kit";
    const straight = data.planner === "straight-808-kit";
    const dynamic = data.planner === "dynamic-808-kit";
    const groove = data.planner === "groove-808-kit";
    const responsive = data.planner === "responsive-808-kit";
    const kit808 = data.planner === "808-kit";
    const seededTempo = data.planner === "seed-tempo-kit";
    const steady = data.planner === "original-steady-kit";
    const luminous = data.planner === "luminous-kit";
    const rich = data.planner === "rich-phrases";
    const remembering = data.planner === "remembering-phrases";
    const granular = data.planner === "granular-lead-organ";
    const Planner = arrival ? OpenModular.ArrivalStudyEnsemble : connected ? OpenModular.ConnectedStudyEnsemble : arc ? OpenModular.ArcStudyEnsemble : dotted ? OpenModular.DottedStudyEnsemble : spectral ? OpenModular.SpectralStudyEnsemble : arch ? OpenModular.ArchStudyEnsemble : cathedral ? OpenModular.CathedralStudyEnsemble : arpeggio ? OpenModular.ArpeggioStudyEnsemble : openHats ? OpenModular.OpenHatStudyEnsemble : singing ? OpenModular.SingingStudyEnsemble : pulse ? OpenModular.PulseStudyEnsemble : free ? OpenModular.FreeStudyEnsemble : opening ? OpenModular.OpeningStudyEnsemble : residue ? OpenModular.ResidueStudyEnsemble : rhythmShift ? OpenModular.RhythmShiftStudyEnsemble : bellSwell ? OpenModular.BellSwellStudyEnsemble : hatVariation ? OpenModular.HatVariationStudyEnsemble : pickup ? OpenModular.PickupStudyEnsemble : bloom ? OpenModular.BloomStudyEnsemble : quietHat ? OpenModular.QuietHatStudyEnsemble : noRide ? OpenModular.NoRideStudyEnsemble : gentleBell ? OpenModular.GentleBellStudyEnsemble : referenceVoicing ? OpenModular.ReferenceVoicingStudyEnsemble : warmArc ? OpenModular.WarmArcStudyEnsemble : climate ? OpenModular.ClimateStudyEnsemble : muted ? OpenModular.MutedKickStudyEnsemble : foreground ? OpenModular.ForegroundStudyEnsemble : warm ? OpenModular.WarmStudyEnsemble : reference ? OpenModular.ReferenceEnsemble : moving ? OpenModular.MovingDubEnsemble : dub ? OpenModular.DubEnsemble : harmonic ? OpenModular.HarmonicEnsemble : structured ? OpenModular.StructuredEnsemble : separate ? OpenModular.DrummerEnsemble : faster ? OpenModular.FasterKitEnsemble : straight ? OpenModular.StraightKitEnsemble : dynamic ? OpenModular.DynamicKitEnsemble : groove ? OpenModular.GrooveKitEnsemble : responsive ? OpenModular.ResponsiveKitEnsemble : kit808 ? OpenModular.TR808KitEnsemble : seededTempo ? OpenModular.SeedTempoKitEnsemble : steady ? OpenModular.SteadyKitEnsemble : luminous ? OpenModular.LuminousEnsemble : rich ? OpenModular.RichPhraseEnsemble : remembering ? OpenModular.RememberingEnsemble : granular ? OpenModular.GranularLeadOrganEnsemble : scaleLead ? OpenModular.ScaleLeadOrganEnsemble : leadOrgan ? OpenModular.LeadOrganEnsemble : legacy ? OpenModular.Ensemble : OpenModular.BlockEnsemble;
    const ensemble = new Planner({ arrangement: data.arrangement, seed: data.seed, tone: data.tone, now: 0,
      snareFreeTurn:data.snareFreeTurn === true,
      halfTimeBass:data.halfTimeBass === true,
      ...(arrival ? {openFinalHats:data.openFinalHats === true, sevenNoteIntro:data.sevenNoteIntro === true,
        quarterNotes:data.quarterNotes === true, vocalReleases:data.vocalReleases === true,
        vocalOpening:data.vocalOpening ?? false,
        ringFinalHat:data.ringFinalHat === true} : {}),
      durationLimit: legacy ? 1740 : 1770 });
    for (const player of data.players) {
      ensemble.join(player.id, { seed: player.seed, length: player.length, now: 0 });

    }
    if((separate || structured || harmonic || dub || moving || reference || warm || foreground || muted || climate || warmArc || referenceVoicing || gentleBell || noRide || quietHat || bloom || pickup || hatVariation || bellSwell || rhythmShift || residue) && data.drummer) ensemble.join(data.drummer.id,{...data.drummer,now:0});
    const events = [];
    for (let tick = 0; tick <= 9000 && ensemble.members.size; tick++) {
      const now = tick / 5;
      events.push(...ensemble.plan(now).events);
    }
    if (!events.length) throw Error("No notes were generated.");
    const included = events.filter(e => e.at <= 1800);
    if(steady || seededTempo || kit808 || responsive || groove || dynamic || straight || faster || separate || structured || harmonic || dub || moving || reference || warm || foreground || muted || climate || warmArc || referenceVoicing || gentleBell || noRide || quietHat || bloom || pickup || hatVariation || bellSwell || rhythmShift || residue) included.sort((a,b)=>a.at-b.at||a.id-b.id);
    const origin = included[0].at;
    const score = { format: "open-modular", version: dotted ? OpenModular.lineVersion(ensemble.arrangement, connected) : spectral ? 71 : cathedral ? 70 : arpeggio ? 69 : openHats ? 68 : singing ? 67 : pulse ? 61 : free ? 60 : opening ? 59 : residue ? 58 : rhythmShift ? 57 : bellSwell ? 56 : hatVariation ? 55 : pickup ? 54 : bloom ? 53 : quietHat ? 52 : noRide ? 51 : gentleBell ? 50 : referenceVoicing ? 49 : warmArc ? 48 : climate ? 47 : muted ? 46 : foreground ? 45 : warm ? 44 : reference ? 41 : moving ? 40 : dub ? 39 : harmonic ? 38 : structured ? 37 : separate ? 36 : faster ? 35 : straight ? 34 : dynamic ? 33 : groove ? 32 : responsive ? 31 : kit808 ? 30 : seededTempo ? 29 : steady ? 28 : luminous ? 27 : rich ? 26 : remembering ? 25 : granular ? 24 : scaleLead ? 23 : leadOrgan ? 22 : legacy ? 17 : 18, seed: data.seed, tone: data.tone,
      ...((dub || moving || reference || warm || foreground || muted || climate || warmArc || referenceVoicing || gentleBell || noRide || quietHat || bloom || pickup || hatVariation || bellSwell || rhythmShift || residue) ? { masterBpm: ensemble.masterBpm } : {}),
      ...(data.drumMix !== undefined ? { drumMix: data.drumMix } : {}),
      events: included.map(({ at, ...event }) => ({ ...event, time: at - origin })) };
    self.postMessage({ score: OpenModular.validateScore(score) });
  } catch (error) { self.postMessage({ error: error.message }); }
};
