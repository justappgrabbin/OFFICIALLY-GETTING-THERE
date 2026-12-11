/**
 * UI Creator Position Vector Helper (P1..P8):
 * Provides deterministic cosine & residual position projection for creator social cards.
 * Subordinate to the canonical 13-part Generative Address System, Section 13 BigInt codec,
 * and 13x2 (26 planetary) Human Design / Astro Resonance-Network engine in server/symbolic/.
 */
export interface GoverningPrimitive {
  index: number;
  code: string;
  bantuRoot: string;
  nounClass: string;
  name: string;
  positionRole: string;
  inRelationToYou: string;
  youInRelationToIt: string;
  keywords: string[];
}

export const GOVERNING_PRIMES: GoverningPrimitive[] = [
  {
    index: 0,
    code: 'P1',
    bantuRoot: 'ki-kitu',
    nounClass: 'ki-7',
    name: 'Origin & Identity',
    positionRole: 'Anchor',
    inRelationToYou: 'Defines your non-negotiable signal and core craft signature.',
    youInRelationToIt: 'You stand as the source invariant that stays recognizable across domains.',
    keywords: ['identity', 'origin', 'voice', 'craft', 'vision', 'brand', 'seed', 'story', 'authentic'],
  },
  {
    index: 1,
    code: 'P2',
    bantuRoot: 'mu-mfumo',
    nounClass: 'mu-3',
    name: 'Structure & Form',
    positionRole: 'Architect',
    inRelationToYou: 'Turns raw inspiration into durable architecture, schema, and boundaries.',
    youInRelationToIt: 'You organize ambiguity into repeatable containers others can build inside.',
    keywords: ['structure', 'architecture', 'schema', 'system', 'design', 'frame', 'model', 'code', 'spec'],
  },
  {
    index: 2,
    code: 'P3',
    bantuRoot: 'ku-mwendo',
    nounClass: 'ku-17',
    name: 'Flow & Trajectory',
    positionRole: 'Navigator',
    inRelationToYou: 'Governs momentum, distribution pipelines, and sequence timing.',
    youInRelationToIt: 'You keep energy moving cleanly from state to state without stagnation.',
    keywords: ['flow', 'distribution', 'pipeline', 'growth', 'cadence', 'momentum', 'route', 'stream', 'audience'],
  },
  {
    index: 3,
    code: 'P4',
    bantuRoot: 'ku-unda',
    nounClass: 'ku-15',
    name: 'Catalyst & Synthesis',
    positionRole: 'Maker',
    inRelationToYou: 'Converts potential and primitives into executable, tangible work.',
    youInRelationToIt: 'You are the causative force (-is-) that turns components into new capability.',
    keywords: ['build', 'create', 'synthesize', 'produce', 'craft', 'prototype', 'compile', 'make', 'music', 'video'],
  },
  {
    index: 4,
    code: 'P5',
    bantuRoot: 'ba-umoja',
    nounClass: 'ba-2',
    name: 'Resonance & Exchange',
    positionRole: 'Connector',
    inRelationToYou: 'Measures harmonic alignment and reciprocal value between creators.',
    youInRelationToIt: 'You multiply reach by pairing complementary positions rather than competing.',
    keywords: ['collaborate', 'community', 'resonance', 'partner', 'network', 'share', 'team', 'co-create', 'exchange'],
  },
  {
    index: 5,
    code: 'P6',
    bantuRoot: 'bu-sheria',
    nounClass: 'bu-14',
    name: 'Boundary & Law',
    positionRole: 'Validator',
    inRelationToYou: 'Establishes verification invariants, truth tests, and sustainable economics.',
    youInRelationToIt: 'You protect quality and enforce contracts so trust compounds over time.',
    keywords: ['verify', 'test', 'truth', 'rule', 'pricing', 'contract', 'quality', 'law', 'validate', 'constraint'],
  },
  {
    index: 6,
    code: 'P7',
    bantuRoot: 'mu-rejea',
    nounClass: 'mu-18',
    name: 'Repair & Inversion',
    positionRole: 'Debugger',
    inRelationToYou: 'Reveals hidden bottlenecks and transforms failures into structural leverage.',
    youInRelationToIt: 'You apply reversive (-ul-) correction when systems break or stall.',
    keywords: ['fix', 'debug', 'recover', 'repair', 'pivot', 'bottleneck', 'blocker', 'resolve', 'refactor'],
  },
  {
    index: 7,
    code: 'P8',
    bantuRoot: 'pa-mahali',
    nounClass: 'pa-16',
    name: 'Locus & Manifestation',
    positionRole: 'Finisher',
    inRelationToYou: 'Grounds abstract plans into the concrete moment and deliverable right in front of you.',
    youInRelationToIt: 'You play the exact position demanded by the present opportunity and ship.',
    keywords: ['launch', 'ship', 'publish', 'deploy', 'mount', 'deliver', 'execute', 'present', 'finish'],
  },
];

export interface ResonanceMetrics {
  cosineResonance: number;
  complementarity: number;
  combinedAlignment: number;
  sharedStrongestPrimitive: GoverningPrimitive;
  complementaryPair: {
    youCover: GoverningPrimitive[];
    partnerCovers: GoverningPrimitive[];
  };
}

export interface RecursiveStep {
  step: number;
  primitive: GoverningPrimitive;
  actionTitle: string;
  formulaUpdate: string;
  residualBefore: number;
  residualAfter: number;
  leverageGain: number;
  stateVector: number[];
}

export interface ProblemPositionAnalysis {
  demandVector: number[];
  anchorPrimitives: Array<{ primitive: GoverningPrimitive; leverage: number }>;
  gapPrimitives: Array<{ primitive: GoverningPrimitive; gap: number }>;
  solvabilityScore: number;
  nextImmediateAction: string;
  recursiveTrajectory: RecursiveStep[];
}

export function normalizeVector8(vec: number[]): number[] {
  const arr = Array.from({ length: 8 }, (_, i) => {
    const v = Number(vec[i] ?? 0);
    return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
  });
  const norm = Math.sqrt(arr.reduce((s, x) => s + x * x, 0));
  if (norm === 0) return [0.5, 0.35, 0.35, 0.35, 0.35, 0.35, 0.35, 0.35];
  return arr.map((v) => Number((v / norm).toFixed(4)));
}

export function inferDemandVectorFromText(text: string): number[] {
  const lower = text.toLowerCase();
  const raw = GOVERNING_PRIMES.map((p) => {
    let score = 0.18;
    for (const kw of p.keywords) {
      if (lower.includes(kw)) score += 0.24;
    }
    return Math.min(1, score);
  });
  return normalizeVector8(raw);
}

export function cosineResonance(u: number[], v: number[]): number {
  let dot = 0;
  let normU = 0;
  let normV = 0;
  for (let i = 0; i < 8; i++) {
    const a = u[i] ?? 0;
    const b = v[i] ?? 0;
    dot += a * b;
    normU += a * a;
    normV += b * b;
  }
  const denom = Math.sqrt(normU) * Math.sqrt(normV);
  if (denom === 0) return 0;
  return Number(Math.max(0, Math.min(1, dot / denom)).toFixed(4));
}

export function computeResonanceBetweenCreators(
  you: number[],
  partner: number[],
  targetDemand?: number[]
): ResonanceMetrics {
  const cos = cosineResonance(you, partner);
  const demand = targetDemand ?? [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
  let demandSum = 0;
  let coveredSum = 0;
  let l1Diff = 0;
  const youCover: GoverningPrimitive[] = [];
  const partnerCovers: GoverningPrimitive[] = [];

  let bestSharedIdx = 0;
  let bestSharedScore = -1;

  for (let i = 0; i < 8; i++) {
    const ui = you[i] ?? 0;
    const vi = partner[i] ?? 0;
    const ci = demand[i] ?? 0.5;
    demandSum += ci;
    coveredSum += ci * Math.max(ui, vi);
    l1Diff += Math.abs(ui - vi);

    if (ui * vi > bestSharedScore) {
      bestSharedScore = ui * vi;
      bestSharedIdx = i;
    }
    if (ui - vi > 0.08) youCover.push(GOVERNING_PRIMES[i]);
    else if (vi - ui > 0.08) partnerCovers.push(GOVERNING_PRIMES[i]);
  }

  const coverage = demandSum > 0 ? coveredSum / demandSum : 0;
  const diffBonus = Math.min(0.22, (l1Diff / 8) * 0.45);
  const complementarity = Number(Math.max(0, Math.min(1, coverage * 0.85 + diffBonus)).toFixed(4));
  const combinedAlignment = Number((0.55 * cos + 0.45 * complementarity).toFixed(4));

  return {
    cosineResonance: cos,
    complementarity,
    combinedAlignment,
    sharedStrongestPrimitive: GOVERNING_PRIMES[bestSharedIdx],
    complementaryPair: { youCover, partnerCovers },
  };
}

export function solvePositionRecursively(
  creatorVector: number[],
  demandVector: number[],
  alpha = 0.58
): ProblemPositionAnalysis {
  const u = Array.from({ length: 8 }, (_, i) => Number(creatorVector[i] ?? 0));
  const c = Array.from({ length: 8 }, (_, i) => Number(demandVector[i] ?? 0));

  const anchors: Array<{ primitive: GoverningPrimitive; leverage: number }> = [];
  const gaps: Array<{ primitive: GoverningPrimitive; gap: number }> = [];

  for (let i = 0; i < 8; i++) {
    const leverage = Number((c[i] * u[i]).toFixed(4));
    const gap = Number(Math.max(0, c[i] - u[i]).toFixed(4));
    anchors.push({ primitive: GOVERNING_PRIMES[i], leverage });
    if (gap > 0.03) {
      gaps.push({ primitive: GOVERNING_PRIMES[i], gap });
    }
  }

  anchors.sort((a, b) => b.leverage - a.leverage);
  gaps.sort((a, b) => b.gap - a.gap);

  const l2Residual = (state: number[]): number => {
    let sumSq = 0;
    for (let i = 0; i < 8; i++) {
      const diff = Math.max(0, c[i] - state[i]);
      sumSq += diff * diff;
    }
    return Number(Math.sqrt(sumSq).toFixed(4));
  };

  let current = [...u];
  const steps: RecursiveStep[] = [];
  const orderedIndices = [...gaps.map((g) => g.primitive.index)];
  if (orderedIndices.length === 0) {
    orderedIndices.push(anchors[0].primitive.index);
  }

  for (let s = 0; s < Math.min(4, orderedIndices.length); s++) {
    const idx = orderedIndices[s];
    const prim = GOVERNING_PRIMES[idx];
    const residualBefore = l2Residual(current);
    const delta = Math.max(0, c[idx] - current[idx]);
    const nextState = [...current];
    // Morphological update: primary gap converges by alpha, adjacent harmonic primitives couple by 0.15*alpha
    nextState[idx] = Number(Math.min(1, current[idx] + alpha * Math.max(0.08, delta)).toFixed(4));
    const coupledIdx = (idx + 1) % 8;
    nextState[coupledIdx] = Number(
      Math.min(1, nextState[coupledIdx] + 0.15 * alpha * Math.max(0, c[coupledIdx] - nextState[coupledIdx])).toFixed(4)
    );
    const residualAfter = l2Residual(nextState);
    const leverageGain = Number(Math.max(0, residualBefore - residualAfter).toFixed(4));

    steps.push({
      step: s + 1,
      primitive: prim,
      actionTitle: `Play ${prim.positionRole} (${prim.code}: ${prim.name})`,
      formulaUpdate: `s[${idx}] <- s[${idx}] + ${alpha} * (${c[idx].toFixed(2)} - ${current[idx].toFixed(2)})`,
      residualBefore,
      residualAfter,
      leverageGain,
      stateVector: nextState,
    });
    current = nextState;
  }

  const initialRes = l2Residual(u);
  const normC = Math.sqrt(c.reduce((acc, val) => acc + val * val, 0)) || 1;
  const solvabilityScore = Number(Math.max(0.1, Math.min(1, 1 - initialRes / (normC * 1.4))).toFixed(3));
  const leadAnchor = anchors[0].primitive;
  const leadGap = gaps[0]?.primitive ?? leadAnchor;

  const nextImmediateAction =
    gaps.length > 0
      ? `Lead from your ${leadAnchor.positionRole} strength (${leadAnchor.code}), then close the ${leadGap.code} (${leadGap.name}) gap first—either via a complementary creator or a mounted runtime module.`
      : `Your position already covers every governing primitive of this problem. Ship directly via ${leadAnchor.code} (${leadAnchor.name}).`;

  return {
    demandVector: c,
    anchorPrimitives: anchors.slice(0, 3),
    gapPrimitives: gaps.slice(0, 4),
    solvabilityScore,
    nextImmediateAction,
    recursiveTrajectory: steps,
  };
}
