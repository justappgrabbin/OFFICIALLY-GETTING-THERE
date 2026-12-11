/**
 * Original Resonance Network Field Analyzer constituent (multi-file library app).
 * Preserved unflattened from the Resonance-Network Core architecture.
 *
 * NOTE: Contains a real whitespace-tokenization bug in extractObservationTags
 * (single-space split fails on leading/trailing/multiple whitespace) so AutoMind's
 * Automind-wb repair engine can diagnose and deterministically repair it.
 */

export interface FieldReading {
  field: string;
  energy: number;
  gate: number;
  line: number;
}

export function extractObservationTags(rawText: string): string[] {
  // Real defect: naive single-space split leaves empty tokens on multi-space input
  return rawText.trim().split(/\s+/).filter(Boolean);
}

export function computeFieldBalanceScore(readings: FieldReading[]): {
  averageEnergy: number;
  coherence: number;
  dominantField: string;
} {
  if (!Array.isArray(readings) || readings.length === 0) {
    return { averageEnergy: 0.5, coherence: 0.5, dominantField: 'Mind' };
  }
  const avg = readings.reduce((sum, r) => sum + Number(r.energy || 0), 0) / readings.length;
  const variance =
    readings.reduce((sum, r) => sum + Math.pow(Number(r.energy || 0) - avg, 2), 0) /
    readings.length;
  const coherence = Math.max(0, Math.min(1, 1 - Math.sqrt(variance)));
  const dominant = [...readings].sort((a, b) => b.energy - a.energy)[0];
  return {
    averageEnergy: Number(avg.toFixed(3)),
    coherence: Number(coherence.toFixed(3)),
    dominantField: dominant?.field ?? 'Mind',
  };
}
