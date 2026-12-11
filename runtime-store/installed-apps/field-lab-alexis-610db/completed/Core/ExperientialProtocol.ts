/**
 * Personalized Experiential Protocol — completed natively by AutoMind Construction Lifecycle.
 * Tailored to Alexis (Projector, Emotional).
 */

export interface ExperientialGuidance {
  personalizedFor: string;
  hdType: string;
  authority: string;
  profile: string;
  strategyCue: string;
  authorityCheck: string;
  inquiryPrompt: string;
  suggestedActions: string[];
  linkedGates: number[];
  liveSunGate: number | null;
  harmonicPolarityNote: string;
}

export function personalizeExperientialGuidance(input: {
  observationNote: string;
  experimentTitle: string;
  windowState: string;
  dominantField: string;
}): ExperientialGuidance {
  const owner = "Alexis";
  const hdType = "Projector";
  const authority = "Emotional";
  const profile = "6/3";
  const natalDominant = "Mind";
  const linkedGates: number[] = [23,43,60,19,33,24,21,22];
  const liveSunGate: number | null = 26;
  const note = String(input?.observationNote ?? '').trim();
  const fieldFocus = input?.dominantField || natalDominant;

  const inquiryPrompt =
    input.windowState === 'active-window'
      ? `Active resonance window on ${input.experimentTitle}: observe how ${fieldFocus} responds without forcing an outcome.`
      : `During ${input.windowState.replace(/-/g, ' ')} on ${input.experimentTitle}, log baseline evidence around ${fieldFocus} so transit shifts stay measurable.`;

  const suggestedActions = [
    `Capture a concrete 7-metric observation for ${input.experimentTitle} in Science Notebook.`,
    `Cross-check Gate alignment (Gates ${linkedGates.slice(0, 4).join(', ')}) inside your BodyGraph portal.`,
    note
      ? `Compare your current note ("${note.slice(0, 72)}") against your previous 3 daily check-ins.`
      : 'Record one verifiable shift noticed over the past 24 hours.',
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
    harmonicPolarityNote:
      'Harmony (identical lines 1↔1..6↔6) brings shared wavelength; Resonance (complementary lines 1↔4, 2↔5, 3↔6) brings catalytic complementarity. Neither is universally superior.',
  };
}
