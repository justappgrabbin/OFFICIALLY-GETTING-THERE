// runtime-store/installed-apps/field-lab-alexis-610db/completed/Core/FieldAnalyzer.ts
function extractObservationTags(rawText) {
  return rawText.trim().split(/\s+/).filter(Boolean);
}
function computeFieldBalanceScore(readings) {
  if (!Array.isArray(readings) || readings.length === 0) {
    return { averageEnergy: 0.5, coherence: 0.5, dominantField: "Mind" };
  }
  const avg = readings.reduce((sum, r) => sum + Number(r.energy || 0), 0) / readings.length;
  const variance = readings.reduce((sum, r) => sum + Math.pow(Number(r.energy || 0) - avg, 2), 0) / readings.length;
  const coherence = Math.max(0, Math.min(1, 1 - Math.sqrt(variance)));
  const dominant = [...readings].sort((a, b) => b.energy - a.energy)[0];
  return {
    averageEnergy: Number(avg.toFixed(3)),
    coherence: Number(coherence.toFixed(3)),
    dominantField: dominant?.field ?? "Mind"
  };
}

// runtime-store/installed-apps/field-lab-alexis-610db/completed/Core/TransitWindowEngine.ts
var WORKBENCH_EXPERIMENTS = [
  {
    id: "gate46-joy",
    field: "Heart",
    gate: 46,
    planet: "Venus",
    title: "Gate 46 Joy & Embodiment",
    hypothesis: "When Gate 46 is active with Venus transit, joy and somatic trust observations shift within 72 hours.",
    metric: "joy"
  },
  {
    id: "gate43-clarity",
    field: "Mind",
    gate: 43,
    planet: "Jupiter",
    title: "Gate 43 Insight Clarity",
    hypothesis: "When Gate 43 activates with Jupiter, conceptual clarity and breakthrough density shift measurably.",
    metric: "clarity"
  },
  {
    id: "gate29-perseverance",
    field: "Body",
    gate: 29,
    planet: "Mars",
    title: "Gate 29 Commitment Perseverance",
    hypothesis: "When Gate 29 aligns with Mars, pacing and commitment sustainability show distinct patterns.",
    metric: "energy"
  },
  {
    id: "gate1-manifestation",
    field: "Form",
    gate: 1,
    planet: "Jupiter",
    title: "Gate 1 Creative Manifestation",
    hypothesis: "When Gate 1 aligns with Jupiter, creative completion and original expression shift.",
    metric: "completion"
  },
  {
    id: "gate15-synchronicity",
    field: "Spirit",
    gate: 15,
    planet: "Pluto",
    title: "Gate 15 Rhythm & Synchronicity",
    hypothesis: "When Gate 15 aligns with Pluto, rhythm alignment and synchronistic encounters shift.",
    metric: "synchronicity"
  },
  {
    id: "gate36-crisis",
    field: "Shadow",
    gate: 36,
    planet: "Mars",
    title: "Gate 36 Emotional Turbulence",
    hypothesis: "When Gate 36 aligns with Mars, emotional volatility and transition pacing require deliberate observation.",
    metric: "volatility"
  }
];
function evaluateExperimentWindow(params) {
  const experiment = WORKBENCH_EXPERIMENTS.find((e) => e.id === params.experimentId) ?? WORKBENCH_EXPERIMENTS[0];
  const natalActive = Array.isArray(params.natalActiveGates) ? params.natalActiveGates.includes(experiment.gate) : false;
  const transitAligned = params.liveSunGate === experiment.gate;
  const windowState = natalActive && transitAligned ? "active-window" : natalActive ? "natal-gate-active" : transitAligned ? "transit-window" : "baseline";
  return { experiment, natalActive, transitAligned, windowState };
}

// runtime-store/installed-apps/field-lab-alexis-610db/completed/Core/ExperientialProtocol.ts
function personalizeExperientialGuidance(input) {
  const owner = "Alexis";
  const hdType = "Projector";
  const authority = "Emotional";
  const profile = "6/3";
  const natalDominant = "Mind";
  const linkedGates = [23, 43, 60, 19, 33, 24, 21, 22];
  const liveSunGate = 26;
  const note = String(input?.observationNote ?? "").trim();
  const fieldFocus = input?.dominantField || natalDominant;
  const inquiryPrompt = input.windowState === "active-window" ? `Active resonance window on ${input.experimentTitle}: observe how ${fieldFocus} responds without forcing an outcome.` : `During ${input.windowState.replace(/-/g, " ")} on ${input.experimentTitle}, log baseline evidence around ${fieldFocus} so transit shifts stay measurable.`;
  const suggestedActions = [
    `Capture a concrete 7-metric observation for ${input.experimentTitle} in Science Notebook.`,
    `Cross-check Gate alignment (Gates ${linkedGates.slice(0, 4).join(", ")}) inside your BodyGraph portal.`,
    note ? `Compare your current note ("${note.slice(0, 72)}") against your previous 3 daily check-ins.` : "Record one verifiable shift noticed over the past 24 hours."
  ];
  return {
    personalizedFor: owner,
    hdType,
    authority,
    profile,
    strategyCue: "Observe the field deeply and share guidance where recognition and invitation are clear.",
    authorityCheck: "Allow the emotional wave to settle across at least one full cycle before locking conclusions.",
    inquiryPrompt,
    suggestedActions,
    linkedGates,
    liveSunGate,
    harmonicPolarityNote: "Harmony (identical lines 1\u21941..6\u21946) brings shared wavelength; Resonance (complementary lines 1\u21944, 2\u21945, 3\u21946) brings catalytic complementarity. Neither is universally superior."
  };
}

// runtime-store/installed-apps/field-lab-alexis-610db/completed/index.ts
function runFieldWorkbench(input = {}) {
  const experimentId = input.experimentId || "gate43-clarity";
  const observationNote = input.observationNote || "Observing conceptual clarity during active transit study.";
  const tagText = input.tagText || "  clarity   gate43   transit  ";
  const natalActiveGates = Array.isArray(input.natalActiveGates) ? input.natalActiveGates : [43, 26];
  const liveSunGate = typeof input.liveSunGate === "number" ? input.liveSunGate : 26;
  const tags = extractObservationTags(tagText);
  const balance = computeFieldBalanceScore(
    Array.isArray(input.fieldReadings) && input.fieldReadings.length > 0 ? input.fieldReadings : [
      { field: "Mind", energy: 0.78, gate: 43, line: 2 },
      { field: "Heart", energy: 0.65, gate: 46, line: 4 },
      { field: "Body", energy: 0.71, gate: 29, line: 1 }
    ]
  );
  const windowEval = evaluateExperimentWindow({
    experimentId,
    natalActiveGates,
    liveSunGate
  });
  const guidance = personalizeExperientialGuidance({
    observationNote,
    experimentTitle: windowEval.experiment.title,
    windowState: windowEval.windowState,
    dominantField: balance.dominantField
  });
  const metricValues = Object.values(input.metrics ?? {}).filter(
    (v) => typeof v === "number" && Number.isFinite(v)
  );
  const meanMetric = metricValues.length > 0 ? Number((metricValues.reduce((a, b) => a + b, 0) / metricValues.length).toFixed(2)) : null;
  return {
    ok: true,
    appName: "Resonance Field Workbench",
    experiment: windowEval.experiment,
    windowState: windowEval.windowState,
    natalActive: windowEval.natalActive,
    transitAligned: windowEval.transitAligned,
    extractedTags: tags,
    fieldBalance: balance,
    meanMetric,
    guidance,
    recordedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
export {
  runFieldWorkbench
};
