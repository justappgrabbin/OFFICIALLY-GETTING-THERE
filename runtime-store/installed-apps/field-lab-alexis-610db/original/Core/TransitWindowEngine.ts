/**
 * Original Resonance Network Transit Window Engine constituent.
 * Evaluates the six core Field Science experiments against natal and live transit gates.
 */

export interface FieldExperimentSpec {
  id: string;
  field: string;
  gate: number;
  planet: string;
  title: string;
  hypothesis: string;
  metric: string;
}

export const WORKBENCH_EXPERIMENTS: readonly FieldExperimentSpec[] = [
  {
    id: 'gate46-joy',
    field: 'Heart',
    gate: 46,
    planet: 'Venus',
    title: 'Gate 46 Joy & Embodiment',
    hypothesis: 'When Gate 46 is active with Venus transit, joy and somatic trust observations shift within 72 hours.',
    metric: 'joy',
  },
  {
    id: 'gate43-clarity',
    field: 'Mind',
    gate: 43,
    planet: 'Jupiter',
    title: 'Gate 43 Insight Clarity',
    hypothesis: 'When Gate 43 activates with Jupiter, conceptual clarity and breakthrough density shift measurably.',
    metric: 'clarity',
  },
  {
    id: 'gate29-perseverance',
    field: 'Body',
    gate: 29,
    planet: 'Mars',
    title: 'Gate 29 Commitment Perseverance',
    hypothesis: 'When Gate 29 aligns with Mars, pacing and commitment sustainability show distinct patterns.',
    metric: 'energy',
  },
  {
    id: 'gate1-manifestation',
    field: 'Form',
    gate: 1,
    planet: 'Jupiter',
    title: 'Gate 1 Creative Manifestation',
    hypothesis: 'When Gate 1 aligns with Jupiter, creative completion and original expression shift.',
    metric: 'completion',
  },
  {
    id: 'gate15-synchronicity',
    field: 'Spirit',
    gate: 15,
    planet: 'Pluto',
    title: 'Gate 15 Rhythm & Synchronicity',
    hypothesis: 'When Gate 15 aligns with Pluto, rhythm alignment and synchronistic encounters shift.',
    metric: 'synchronicity',
  },
  {
    id: 'gate36-crisis',
    field: 'Shadow',
    gate: 36,
    planet: 'Mars',
    title: 'Gate 36 Emotional Turbulence',
    hypothesis: 'When Gate 36 aligns with Mars, emotional volatility and transition pacing require deliberate observation.',
    metric: 'volatility',
  },
];

export function evaluateExperimentWindow(params: {
  experimentId: string;
  natalActiveGates: number[];
  liveSunGate: number | null;
}): {
  experiment: FieldExperimentSpec;
  natalActive: boolean;
  transitAligned: boolean;
  windowState: 'active-window' | 'natal-gate-active' | 'transit-window' | 'baseline';
} {
  const experiment =
    WORKBENCH_EXPERIMENTS.find((e) => e.id === params.experimentId) ?? WORKBENCH_EXPERIMENTS[0];
  const natalActive = Array.isArray(params.natalActiveGates)
    ? params.natalActiveGates.includes(experiment.gate)
    : false;
  const transitAligned = params.liveSunGate === experiment.gate;
  const windowState =
    natalActive && transitAligned
      ? 'active-window'
      : natalActive
      ? 'natal-gate-active'
      : transitAligned
      ? 'transit-window'
      : 'baseline';

  return { experiment, natalActive, transitAligned, windowState };
}
