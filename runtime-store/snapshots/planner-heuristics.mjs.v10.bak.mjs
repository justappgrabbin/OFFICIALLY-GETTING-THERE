// Persistent Operational Logic: Planner Heuristics
// Rewritten autonomously by the symbolic runtime when execution outcomes shift strategy weights.
export const LOGIC_VERSION = 10;

export const STRATEGY_WEIGHTS = {
  "reuseExistingConstituent": 1.4,
  "morphologicalComposition": 1.15,
  "defensiveFallbackSynthesis": 1.25,
  "ruleGuidedNormalization": 2.25
};

export function rankStrategyCandidates(candidates, context = {}) {
  const preferSafety = Boolean(context.requireStrictValidation);
  return [...candidates].sort((a, b) => {
    const baseA = (STRATEGY_WEIGHTS[a.strategy] ?? 1.0) + (a.reuseCount ?? 0) * 0.2;
    const baseB = (STRATEGY_WEIGHTS[b.strategy] ?? 1.0) + (b.reuseCount ?? 0) * 0.2;
    const safetyA = preferSafety && a.hasGuards ? 0.5 : 0;
    const safetyB = preferSafety && b.hasGuards ? 0.5 : 0;
    return (baseB + safetyB) - (baseA + safetyA);
  });
}

export function selectRepairOperator(failureMessage) {
  const msg = String(failureMessage || '').toLowerCase();
  if (msg.includes('null') || msg.includes('undefined') || msg.includes('empty')) {
    return 'inject-null-guard';
  }
  if (msg.includes('nan') || msg.includes('divide') || msg.includes('zero')) {
    return 'inject-zero-divisor-guard';
  }
  if (msg.includes('type') || msg.includes('number') || msg.includes('coerce')) {
    return 'inject-numeric-coercion';
  }
  return 'wrap-defensive-fallback';
}
