import { computeFieldBalanceScore, extractObservationTags, type FieldReading } from './Core/FieldAnalyzer';
import { evaluateExperimentWindow } from './Core/TransitWindowEngine';
import { personalizeExperientialGuidance } from './Core/ExperientialProtocol';

export interface FieldWorkbenchInput {
  experimentId?: string;
  observationNote?: string;
  tagText?: string;
  metrics?: Record<string, number>;
  natalActiveGates?: number[];
  liveSunGate?: number | null;
  fieldReadings?: FieldReading[];
}

export function runFieldWorkbench(input: FieldWorkbenchInput = {}) {
  const experimentId = input.experimentId || 'gate43-clarity';
  const observationNote =
    input.observationNote || 'Observing conceptual clarity during active transit study.';
  const tagText = input.tagText || '  clarity   gate43   transit  ';
  const natalActiveGates = Array.isArray(input.natalActiveGates) ? input.natalActiveGates : [43, 26];
  const liveSunGate = typeof input.liveSunGate === 'number' ? input.liveSunGate : 26;

  const tags = extractObservationTags(tagText);
  const balance = computeFieldBalanceScore(
    Array.isArray(input.fieldReadings) && input.fieldReadings.length > 0
      ? input.fieldReadings
      : [
          { field: 'Mind', energy: 0.78, gate: 43, line: 2 },
          { field: 'Heart', energy: 0.65, gate: 46, line: 4 },
          { field: 'Body', energy: 0.71, gate: 29, line: 1 },
        ]
  );

  const windowEval = evaluateExperimentWindow({
    experimentId,
    natalActiveGates,
    liveSunGate,
  });

  const guidance = personalizeExperientialGuidance({
    observationNote,
    experimentTitle: windowEval.experiment.title,
    windowState: windowEval.windowState,
    dominantField: balance.dominantField,
  });

  const metricValues = Object.values(input.metrics ?? {}).filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v)
  );
  const meanMetric =
    metricValues.length > 0
      ? Number((metricValues.reduce((a, b) => a + b, 0) / metricValues.length).toFixed(2))
      : null;

  return {
    ok: true,
    appName: 'Resonance Field Workbench',
    experiment: windowEval.experiment,
    windowState: windowEval.windowState,
    natalActive: windowEval.natalActive,
    transitAligned: windowEval.transitAligned,
    extractedTags: tags,
    fieldBalance: balance,
    meanMetric,
    guidance,
    recordedAt: new Date().toISOString(),
  };
}
