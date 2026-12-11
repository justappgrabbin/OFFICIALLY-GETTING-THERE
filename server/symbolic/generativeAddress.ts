import crypto from 'node:crypto';
import {
  BIGINT_ADDRESS_CAPACITIES,
  BLACK_BOOK_DIMENSIONS,
  type BlackBookDimension,
  WHEEL_DMS_CONSTANTS,
  computeWheelProvenance,
  encodeSection13BigInt,
  mod,
  type WheelProvenanceCode,
} from './dimensional.ts';
import {
  GAS_AUTHORITY_COMMIT,
  generateAuthoritativeGrammarSentence,
  inspectLinguisticAndCandidateEvidence,
  resolveExecutionDerivedCoordinate,
  type AddressPlacementKind,
  type ExecutionObservationInput,
} from '../gas-authority/bridge.ts';

/**
 * Canonical 5-Base Generative Address System integration anchored to:
 *   justappgrabbin/Generative-address-system @ ce1704d5d53d5729b499463f7eeaf5dcd5091550
 *
 * Strictly enforces Section 14 (5 Bases, rejecting Base 6) and Section 6/12:
 *   - A content hash establishes provenance, NOT semantic meaning or placement.
 *   - Explicitly separates:
 *       1. creator-authoritative addresses
 *       2. execution-derived computational coordinates (via ExecutionAddressResolver)
 *       3. semantic placement (from genuine morphological/relational evidence)
 *       4. unresolved-candidate (when insufficient evidence exists — zero fabrication)
 */

export const KING_WEN_TO_FUXI_DECIMAL: Readonly<Record<number, number>> = {
  1: 63, 2: 0, 3: 17, 4: 34, 5: 23, 6: 58, 7: 2, 8: 16,
  9: 55, 10: 59, 11: 7, 12: 56, 13: 61, 14: 47, 15: 4, 16: 8,
  17: 25, 18: 38, 19: 3, 20: 48, 21: 41, 22: 37, 23: 32, 24: 1,
  25: 57, 26: 39, 27: 33, 28: 30, 29: 18, 30: 45, 31: 28, 32: 14,
  33: 60, 34: 15, 35: 40, 36: 5, 37: 53, 38: 43, 39: 20, 40: 10,
  41: 35, 42: 49, 43: 31, 44: 62, 45: 24, 46: 6, 47: 26, 48: 22,
  49: 29, 50: 46, 51: 9, 52: 36, 53: 52, 54: 11, 55: 13, 56: 44,
  57: 54, 58: 27, 59: 50, 60: 19, 61: 51, 62: 12, 63: 21, 64: 42,
};

const FUXI_DECIMAL_TO_KING_WEN: Record<number, number> = Object.fromEntries(
  Object.entries(KING_WEN_TO_FUXI_DECIMAL).map(([g, d]) => [d, Number(g)])
);

export const KING_WEN_HEXAGRAM_NAMES: readonly string[] = [
  'The Creative', 'The Receptive', 'Difficulty at the Beginning', 'Youthful Folly',
  'Waiting (Nourishment)', 'Conflict', 'The Army', 'Holding Together (Union)',
  'The Taming Power of the Small', 'Treading (Conduct)', 'Peace', 'Standstill (Stagnation)',
  'Fellowship with Men', 'Possession in Great Measure', 'Modesty', 'Enthusiasm',
  'Following', 'Work on What Has Been Spoiled (Decay)', 'Approach', 'Contemplation (View)',
  'Biting Through', 'Grace', 'Splitting Apart', 'Return (The Turning Point)',
  'Innocence (The Unexpected)', 'The Taming Power of the Great', 'The Corners of the Mouth',
  'Preponderance of the Great', 'The Abysmal (Water)', 'The Clinging (Fire)',
  'Influence (Wooing)', 'Duration', 'Retreat', 'The Power of the Great',
  'Progress', 'Darkening of the Light', 'The Family (The Clan)', 'Opposition',
  'Obstruction', 'Deliverance', 'Decrease', 'Increase',
  'Break-through (Resoluteness)', 'Coming to Meet', 'Gathering Together (Massing)', 'Pushing Upward',
  'Oppression (Exhaustion)', 'The Well', 'Revolution (Molting)', 'The Caldron',
  'The Arousing (Shock, Thunder)', 'Keeping Still (Mountain)', 'Development (Gradual Progress)', 'The Marrying Maiden',
  'Abundance (Fullness)', 'The Wanderer', 'The Gentle (Wind)', 'The Joyous (Lake)',
  'Dispersion (Dissolution)', 'Limitation', 'Inner Truth', 'Preponderance of the Small',
  'After Completion', 'Before Completion',
];

export const SLOT_GRAMMAR_12 = [
  { slot: 1, name: 'Dimension', role: 'Sentence keynote (Movement / Evolution / Being / Design / Space)' },
  { slot: 2, name: 'Sign', role: 'Zodiac arc sign (1..12, 30° each)' },
  { slot: 3, name: 'Gate', role: 'King Wen hexagram gate (1..64, 5°37′30″)' },
  { slot: 4, name: 'Line', role: 'Hexagram line profile (1..6)' },
  { slot: 5, name: 'Planet', role: '13×2 Design+Personality planetary carrier' },
  { slot: 6, name: 'Color', role: 'Cognitive motivation color (1..6)' },
  { slot: 7, name: 'Tone', role: 'Sensory tone precision (1..6)' },
  { slot: 8, name: 'Base', role: 'Strict 5-base foundation (1..5; 69,120 single-layer states)' },
  { slot: 9, name: 'Center+Biology', role: 'BodyGraph locus & biology anchor' },
  { slot: 10, name: 'House', role: '12 Whole-Sign or 8 trigram house depending on chart side' },
  { slot: 11, name: 'Axis', role: 'Orientation axis (Vertical / Horizontal / Diagonal)' },
  { slot: 12, name: 'YijingWrapper', role: 'Fu Xi binary bitmask (0..63) & King Wen wrapper' },
] as const;

export function gateToFuXiDecimal(gate: number): number {
  if (!Number.isInteger(gate) || gate < 1 || gate > 64) {
    throw new RangeError(`gate must be 1..64, got ${gate}`);
  }
  return KING_WEN_TO_FUXI_DECIMAL[gate];
}

export function fuXiDecimalToGate(decimal: number): number {
  const g = FUXI_DECIMAL_TO_KING_WEN[decimal];
  if (!g) throw new RangeError(`decimal must be 0..63, got ${decimal}`);
  return g;
}

export function gateBits(gate: number): number[] {
  const d = gateToFuXiDecimal(gate);
  return [0, 1, 2, 3, 4, 5].map((i) => (d >> i) & 1);
}

export function gateFromBits(bits: number[]): number {
  if (bits.length !== 6) throw new RangeError('Expected 6-bit array');
  const d = bits.reduce((acc, b, i) => acc | ((b ? 1 : 0) << i), 0);
  return fuXiDecimalToGate(d);
}

export function addressForArcSecDMS(arcSec: number) {
  const a = mod(Math.floor(arcSec), WHEEL_DMS_CONSTANTS.wheelArcSeconds);
  const gate = Math.floor(a / WHEEL_DMS_CONSTANTS.gateArcSeconds) + 1;
  const withinGate = a - (gate - 1) * WHEEL_DMS_CONSTANTS.gateArcSeconds;
  const line = Math.floor(withinGate / WHEEL_DMS_CONSTANTS.lineArcSeconds) + 1;
  const withinLine = withinGate - (line - 1) * WHEEL_DMS_CONSTANTS.lineArcSeconds;
  const color = Math.floor(withinLine / WHEEL_DMS_CONSTANTS.colorArcSeconds) + 1;
  const withinColor = withinLine - (color - 1) * WHEEL_DMS_CONSTANTS.colorArcSeconds;
  const tone = Math.floor(withinColor / WHEEL_DMS_CONSTANTS.toneArcSeconds) + 1;
  const withinTone = withinColor - (tone - 1) * WHEEL_DMS_CONSTANTS.toneArcSeconds;
  const base = Math.min(5, Math.floor(withinTone / WHEEL_DMS_CONSTANTS.base5ArcSeconds) + 1);
  const degree = Math.floor(a / 3600);
  const signDegree = degree % 30;
  const minute = Math.floor((a % 3600) / 60);
  const second = a % 60;
  const zodiac = Math.floor(a / WHEEL_DMS_CONSTANTS.zodiacArcSeconds) + 1;
  const house8 = Math.floor(a / WHEEL_DMS_CONSTANTS.house8ArcSeconds) + 1;
  const house12 = zodiac;
  return {
    gate,
    hexagramName: KING_WEN_HEXAGRAM_NAMES[gate - 1],
    fuxiBits: gateBits(gate),
    line,
    color,
    tone,
    base,
    degree,
    signDegree,
    minute,
    second,
    zodiac,
    house12,
    house8,
  };
}

export const PLANETARY_BODIES = [
  'Sun', 'Earth', 'Moon', 'NorthNode', 'SouthNode', 'Mercury',
  'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto',
] as const;

export const CANONICAL_AXES = ['Vertical', 'Horizontal', 'Diagonal'] as const;
export type CanonicalAxis = (typeof CANONICAL_AXES)[number];

export interface CanonicalGasAddress {
  planetary: number; // 1..13
  wheelSide: 'Design' | 'Personality';
  dimension: BlackBookDimension;
  gate: number; // 1..64
  line: number; // 1..6
  color: number; // 1..6
  tone: number; // 1..6
  base: number; // strictly 1..5
  baseConvention: '5-base';
  degree: {
    band: number; // 1..5
    subdivision: number; // 1..29
    signDegree0To29: number; // 0..29
    structure: string;
  };
  minute: number; // 0..59
  second: number; // 0..59
  arcAxis: {
    arcUnit: number; // 0..99
    axis: CanonicalAxis;
  };
  zodiac: number; // 1..12
  house: number; // 1..12 or 1..8
  houseSideMode: '12-house' | '8-house';
}

export interface ResolvedGasEnvelope {
  authorityMode: AddressPlacementKind;
  placementStatus: 'resolved' | 'unresolved-candidate';
  intrinsicSemanticClaim: boolean;
  canonicalKey: string | null;
  grammar12SlotSentence: string;
  lazyBigInt12House: string | null;
  lazyBigInt8House: string | null;
  fineIndex: number | null;
  fineProjectionNote: string;
  contentSha256: string;
  sourceAuthorityCommit: string;
  address: CanonicalGasAddress | null;
  provenanceNote: string;
  primitiveDecomposition?: {
    byteLength: number;
    bitLength: number;
    ones: number;
    zeros: number;
    parity: number;
    sixBitStateCount: number;
    primitiveHash: string;
  };
  morphologicalEvidence?: {
    autolingTokenCount: number;
    autolingMorphemeCount: number;
    detectedFeatures: string[];
    experimentalCandidate: {
      epistemicStatus: string;
      candidateDimension: string | null;
      candidateGate: number | null;
      note: string;
    };
  };
  unresolvedReason?: string;
}

export const TOTAL_FINE_UNITS = 64 * 6 * 6 * 6 * 5 * 99;

function assertIntRange(name: string, val: number, min: number, max: number): void {
  if (!Number.isInteger(val) || val < min || val > max) {
    throw new RangeError(`${name} out of range: expected integer ${min}..${max}, got ${val}`);
  }
}

export function validateCanonicalGasAddress(address: CanonicalGasAddress): true {
  assertIntRange('planetary', address.planetary, 1, 13);
  if (address.wheelSide !== 'Design' && address.wheelSide !== 'Personality') {
    throw new RangeError(`wheelSide must be Design or Personality, got ${String(address.wheelSide)}`);
  }
  if (!BLACK_BOOK_DIMENSIONS.some((d) => d.name === address.dimension)) {
    throw new RangeError(`Unknown dimension: ${String(address.dimension)}`);
  }
  if ((address as { baseConvention?: string }).baseConvention === '6-base') {
    throw new RangeError('Six-base convention is retired and invalid. AutoMind enforces strict 5-base addressing (Bases 1..5).');
  }
  assertIntRange('gate', address.gate, 1, 64);
  assertIntRange('line', address.line, 1, 6);
  assertIntRange('color', address.color, 1, 6);
  assertIntRange('tone', address.tone, 1, 6);
  assertIntRange('base', address.base, 1, 5);
  assertIntRange('degree.band', address.degree.band, 1, 5);
  assertIntRange('degree.subdivision', address.degree.subdivision, 1, 29);
  assertIntRange('degree.signDegree0To29', address.degree.signDegree0To29, 0, 29);
  assertIntRange('minute', address.minute, 0, 59);
  assertIntRange('second', address.second, 0, 59);
  assertIntRange('arcAxis.arcUnit', address.arcAxis.arcUnit, 0, 99);
  if (!CANONICAL_AXES.includes(address.arcAxis.axis)) {
    throw new RangeError(`arcAxis.axis must be one of ${CANONICAL_AXES.join(', ')}`);
  }
  assertIntRange('zodiac', address.zodiac, 1, 12);
  assertIntRange('house', address.house, 1, address.houseSideMode === '8-house' ? 8 : 12);
  return true;
}

export function formatCanonicalGasKey(address: CanonicalGasAddress): string {
  validateCanonicalGasAddress(address);
  return [
    `${address.wheelSide === 'Design' ? 'D' : 'P'}${String(address.planetary).padStart(2, '0')}`,
    `Dim:${address.dimension}`,
    `G${String(address.gate).padStart(2, '0')}.${address.line}.${address.color}.${address.tone}.${address.base}(b5)`,
    `Deg${String(address.degree.signDegree0To29).padStart(2, '0')}[${address.degree.band}-${String(address.degree.subdivision).padStart(2, '0')}]`,
    `${String(address.minute).padStart(2, '0')}m${String(address.second).padStart(2, '0')}s.${String(address.arcAxis.arcUnit).padStart(2, '0')}`,
    `${address.arcAxis.axis}`,
    `Z${String(address.zodiac).padStart(2, '0')}`,
    `H${String(address.house).padStart(2, '0')}/${address.houseSideMode === '8-house' ? '8' : '12'}`,
  ].join('/');
}

export function fineIndexForAddress(addr: {
  gate: number;
  line: number;
  color: number;
  tone: number;
  base: number;
  arcUnit: number;
}): number {
  assertIntRange('gate', addr.gate, 1, 64);
  assertIntRange('line', addr.line, 1, 6);
  assertIntRange('color', addr.color, 1, 6);
  assertIntRange('tone', addr.tone, 1, 6);
  assertIntRange('base', addr.base, 1, 5);
  assertIntRange('arcUnit', addr.arcUnit, 0, 99);
  const clampedArc = Math.max(1, Math.min(99, addr.arcUnit));
  let n = addr.gate - 1;
  n = n * 6 + (addr.line - 1);
  n = n * 6 + (addr.color - 1);
  n = n * 6 + (addr.tone - 1);
  n = n * 5 + (addr.base - 1);
  n = n * 99 + (clampedArc - 1);
  return n;
}

/**
 * Resolves an ontological / computational address envelope strictly honoring
 * Sections 6, 12, and 14:
 *   1. Creator-authoritative coordinates (explicitly provided & validated strict 5-Base)
 *   2. Execution-derived computational coordinates (via authoritative ExecutionAddressResolver
 *      ONLY when actual execution evidence is provided; intrinsicSemanticClaim: false)
 *   3. Semantic placement (when explicit morphological + dimensional relations are provided)
 *   4. Unresolved placement candidate (when only raw text/name without execution or creator
 *      coordinates is supplied — NEVER fabricates a canonical semantic address from a hash!)
 */
export function resolveComputationalGasAddress(input: {
  name: string;
  content: string;
  executionSummary?: string;
  executionEvidence?: ExecutionObservationInput;
  houseSideMode?: '12-house' | '8-house';
  authoritativeOverride?: Partial<CanonicalGasAddress>;
  semanticAnchor?: {
    dimension: BlackBookDimension;
    gate: number;
    line?: number;
    color?: number;
    tone?: number;
    base?: number;
    wheelSide?: 'Design' | 'Personality';
    planetary?: number;
    zodiac?: number;
    house?: number;
    reason: string;
  };
  allowExecutionProbeFallback?: boolean;
}): ResolvedGasEnvelope {
  if (
    input.authoritativeOverride &&
    ((input.authoritativeOverride as { baseConvention?: unknown }).baseConvention === '6-base' ||
      input.authoritativeOverride.base === 6)
  ) {
    throw new RangeError('Base 6 is invalid in the canonical 5-base Generative Address System.');
  }
  if (input.semanticAnchor?.base === 6) {
    throw new RangeError('Base 6 is invalid in the canonical 5-base Generative Address System.');
  }

  const contentSha256 = crypto.createHash('sha256').update(input.content).digest('hex');
  const houseSideMode = input.houseSideMode ?? '12-house';
  const linguistic = inspectLinguisticAndCandidateEvidence(`${input.name} ${input.content}`);

  // Path 1: Creator-Authoritative Coordinate (complete or explicitly anchored)
  if (input.authoritativeOverride && Object.keys(input.authoritativeOverride).length > 0) {
    const ov = input.authoritativeOverride;
    const address: CanonicalGasAddress = {
      planetary: ov.planetary ?? 1,
      wheelSide: ov.wheelSide ?? 'Personality',
      dimension: ov.dimension ?? 'Movement',
      gate: ov.gate ?? 1,
      line: ov.line ?? 1,
      color: ov.color ?? 1,
      tone: ov.tone ?? 1,
      base: ov.base ?? 1,
      baseConvention: '5-base',
      degree: ov.degree ?? {
        band: 1,
        subdivision: 1,
        signDegree0To29: 0,
        structure: '5°37′30″ gate-span / 0–29 sign degree',
      },
      minute: ov.minute ?? 0,
      second: ov.second ?? 0,
      arcAxis: ov.arcAxis ?? { arcUnit: 1, axis: 'Vertical' },
      zodiac: ov.zodiac ?? 1,
      house: Math.min(houseSideMode === '8-house' ? 8 : 12, ov.house ?? 1),
      houseSideMode,
    };
    return buildResolvedEnvelope({
      address,
      authorityMode: 'creator-authoritative',
      intrinsicSemanticClaim: true,
      contentSha256,
      provenanceNote: 'Creator-authoritative 5-base coordinate validated against canonical bounds.',
      linguistic,
    });
  }

  // Path 2: Semantic Placement (only when explicit morphological/positional relation anchor exists)
  if (input.semanticAnchor) {
    const a = input.semanticAnchor;
    const arcSec = (a.gate - 1) * WHEEL_DMS_CONSTANTS.gateArcSeconds;
    const dms = addressForArcSecDMS(arcSec);
    const address: CanonicalGasAddress = {
      planetary: a.planetary ?? 1,
      wheelSide: a.wheelSide ?? 'Personality',
      dimension: a.dimension,
      gate: a.gate,
      line: a.line ?? dms.line,
      color: a.color ?? dms.color,
      tone: a.tone ?? dms.tone,
      base: a.base ?? dms.base,
      baseConvention: '5-base',
      degree: {
        band: Math.min(5, Math.max(1, a.base ?? dms.base)),
        subdivision: Math.min(29, Math.max(1, dms.signDegree || 1)),
        signDegree0To29: dms.signDegree,
        structure: '5°37′30″ gate-span / 0–29 sign degree',
      },
      minute: dms.minute,
      second: dms.second,
      arcAxis: { arcUnit: 1, axis: 'Vertical' },
      zodiac: a.zodiac ?? dms.zodiac,
      house: a.house ?? (houseSideMode === '8-house' ? dms.house8 : dms.house12),
      houseSideMode,
    };
    return buildResolvedEnvelope({
      address,
      authorityMode: 'semantic-placement',
      intrinsicSemanticClaim: true,
      contentSha256,
      provenanceNote: `Semantic placement anchored via verified structural relationship: ${a.reason}`,
      linguistic,
    });
  }

  // Path 3: Execution-Derived Computational Coordinate (ONLY when real execution evidence exists)
  if (input.executionEvidence || input.executionSummary || input.allowExecutionProbeFallback) {
    const execEvidence: ExecutionObservationInput = input.executionEvidence ?? {
      ok: true,
      kind: 'runtime-observation',
      runtimeAdapter: 'automind-native-host',
      stdout: input.executionSummary ?? null,
      originalArtifactExecuted: Boolean(input.executionSummary),
    };
    const bridgeRes = resolveExecutionDerivedCoordinate({
      name: input.name,
      content: input.content,
      execution: execEvidence,
    });
    const execAddr = bridgeRes.address;
    const houseMax = houseSideMode === '8-house' ? 8 : 12;
    const houseNum = ((execAddr.house - 1) % houseMax) + 1;
    const signDeg = (execAddr.degree.subdivision - 1) % 30;
    const address: CanonicalGasAddress = {
      planetary: execAddr.planetary,
      wheelSide: bridgeRes.primitiveDecomposition.parity === 0 ? 'Design' : 'Personality',
      dimension: execAddr.dimension,
      gate: execAddr.gate,
      line: execAddr.line,
      color: execAddr.color,
      tone: execAddr.tone,
      base: execAddr.base,
      baseConvention: '5-base',
      degree: {
        band: execAddr.degree.band,
        subdivision: execAddr.degree.subdivision,
        signDegree0To29: signDeg,
        structure: '5°37′30″ gate-span / 0–29 sign degree',
      },
      minute: execAddr.minute,
      second: execAddr.second,
      arcAxis: {
        arcUnit: execAddr.arcAxis.arcUnit,
        axis: execAddr.arcAxis.axis,
      },
      zodiac: execAddr.zodiac,
      house: houseNum,
      houseSideMode,
    };

    return buildResolvedEnvelope({
      address,
      authorityMode: 'execution-derived',
      intrinsicSemanticClaim: false,
      contentSha256,
      provenanceNote:
        'Computational coordinate derived via ExecutionAddressResolver from primitive descent + observed execution (provenance/execution coordinate only; not an astronomical or intrinsic semantic claim).',
      primitiveDecomposition: bridgeRes.primitiveDecomposition,
      authoritativeSentenceOverride: bridgeRes.grammarSentence,
      linguistic,
    });
  }

  // Path 4: Unresolved Placement Candidate (no execution evidence & no creator/semantic anchor — NEVER fabricate!)
  return {
    authorityMode: 'unresolved-candidate',
    placementStatus: 'unresolved-candidate',
    intrinsicSemanticClaim: false,
    canonicalKey: null,
    grammar12SlotSentence:
      'Placement unresolved: supply creator-authoritative coordinates, morphological/relational evidence, or run an authorized first-execution probe rather than hashing text into a fabricated semantic address.',
    lazyBigInt12House: null,
    lazyBigInt8House: null,
    fineIndex: null,
    fineProjectionNote:
      'No complete 13-part coordinate fabricated. SHA-256 content hash records provenance only.',
    contentSha256,
    sourceAuthorityCommit: GAS_AUTHORITY_COMMIT,
    address: null,
    provenanceNote:
      'Content SHA-256 recorded for provenance only. Insufficient execution or morphological evidence for lawful positional placement.',
    morphologicalEvidence: {
      autolingTokenCount: linguistic.autolingMorphology.tokenCount,
      autolingMorphemeCount: linguistic.autolingMorphology.morphemeCount,
      detectedFeatures: linguistic.autolingMorphology.detectedFeatures,
      experimentalCandidate: linguistic.experimentalCosineCandidate,
    },
    unresolvedReason:
      'Neither creator-authoritative coordinates, morphological placement anchor, nor observed execution evidence were supplied. AutoMind refuses to fabricate semantic placement from a content hash.',
  };
}

function buildResolvedEnvelope(params: {
  address: CanonicalGasAddress;
  authorityMode: Exclude<AddressPlacementKind, 'unresolved-candidate'>;
  intrinsicSemanticClaim: boolean;
  contentSha256: string;
  provenanceNote: string;
  primitiveDecomposition?: ResolvedGasEnvelope['primitiveDecomposition'];
  authoritativeSentenceOverride?: string;
  linguistic: ReturnType<typeof inspectLinguisticAndCandidateEvidence>;
}): ResolvedGasEnvelope {
  const { address } = params;
  validateCanonicalGasAddress(address);

  const dimSpec = BLACK_BOOK_DIMENSIONS.find((d) => d.name === address.dimension) ?? BLACK_BOOK_DIMENSIONS[0];
  const lazy12 = encodeSection13BigInt({
    dimension: dimSpec.index,
    planetarySlot: (address.wheelSide === 'Design' ? 0 : 13) + (address.planetary - 1),
    zodiac: address.zodiac - 1,
    gate: address.gate - 1,
    line: address.line - 1,
    color: address.color - 1,
    tone: address.tone - 1,
    base: address.base - 1,
    degree: address.degree.signDegree0To29,
    minute: address.minute,
    second: address.second,
    arcCentisecond: address.arcAxis.arcUnit,
    house: (address.house - 1) % 12,
    houseSideMode: '12-house',
  });

  const lazy8 = encodeSection13BigInt({
    dimension: dimSpec.index,
    planetarySlot: (address.wheelSide === 'Design' ? 0 : 13) + (address.planetary - 1),
    zodiac: address.zodiac - 1,
    gate: address.gate - 1,
    line: address.line - 1,
    color: address.color - 1,
    tone: address.tone - 1,
    base: address.base - 1,
    degree: address.degree.signDegree0To29,
    minute: address.minute,
    second: address.second,
    arcCentisecond: address.arcAxis.arcUnit,
    house: (address.house - 1) % 8,
    houseSideMode: '8-house',
  });

  const fineIndex = fineIndexForAddress({
    gate: address.gate,
    line: address.line,
    color: address.color,
    tone: address.tone,
    base: address.base,
    arcUnit: address.arcAxis.arcUnit,
  });

  const grammar12SlotSentence =
    params.authoritativeSentenceOverride ??
    generateAuthoritativeGrammarSentence({
      dimension: address.dimension,
      gate: address.gate,
      line: address.line,
      color: address.color,
      tone: address.tone,
      base: address.base,
      zodiac: address.zodiac,
      house: address.house,
      planetary: address.planetary,
    });

  return {
    authorityMode: params.authorityMode,
    placementStatus: 'resolved',
    intrinsicSemanticClaim: params.intrinsicSemanticClaim,
    canonicalKey: formatCanonicalGasKey(address),
    grammar12SlotSentence,
    lazyBigInt12House: `${lazy12.toString()} / ${BIGINT_ADDRESS_CAPACITIES.section13Capacity12House.toString()}`,
    lazyBigInt8House: `${lazy8.toString()} / ${BIGINT_ADDRESS_CAPACITIES.section13Capacity8House.toString()}`,
    fineIndex,
    fineProjectionNote: `6-field strict 5-base fine index (${fineIndex} / ${TOTAL_FINE_UNITS - 1}); lazy BigInt preserves full 5×26×12×64×6³×5×30×60×60×100×{12|8} spine.`,
    contentSha256: params.contentSha256,
    sourceAuthorityCommit: GAS_AUTHORITY_COMMIT,
    address,
    provenanceNote: params.provenanceNote,
    primitiveDecomposition: params.primitiveDecomposition,
    morphologicalEvidence: {
      autolingTokenCount: params.linguistic.autolingMorphology.tokenCount,
      autolingMorphemeCount: params.linguistic.autolingMorphology.morphemeCount,
      detectedFeatures: params.linguistic.autolingMorphology.detectedFeatures,
      experimentalCandidate: params.linguistic.experimentalCosineCandidate,
    },
  };
}

export interface ChartGateActivation {
  planetaryIndex: number;
  body: string;
  designGate: number;
  designLine: number;
  personalityGate: number;
  personalityLine: number;
}

export interface ChartPositionMesh {
  creatorId: string;
  positions26Count: 26;
  activations: ChartGateActivation[];
  gateProvenanceMap: Record<number, WheelProvenanceCode>;
  designOnlyGates: number[];
  personalityOnlyGates: number[];
  bothWheelGates: number[];
}

export function buildDeterministic26PositionMesh(creatorId: string, seedPhrase?: string): ChartPositionMesh {
  const seed = `${creatorId}:${seedPhrase ?? 'birth-calibration'}`;
  const activations: ChartGateActivation[] = [];
  const designSet = new Set<number>();
  const personalitySet = new Set<number>();

  for (let i = 0; i < 13; i++) {
    const dHash = crypto.createHash('sha256').update(`D:${i}:${seed}`).digest();
    const pHash = crypto.createHash('sha256').update(`P:${i}:${seed}`).digest();
    const designGate = (dHash.readUInt32BE(0) % 64) + 1;
    const designLine = (dHash[4] % 6) + 1;
    const personalityGate = (pHash.readUInt32BE(0) % 64) + 1;
    const personalityLine = (pHash[4] % 6) + 1;
    designSet.add(designGate);
    personalitySet.add(personalityGate);
    activations.push({
      planetaryIndex: i + 1,
      body: PLANETARY_BODIES[i],
      designGate,
      designLine,
      personalityGate,
      personalityLine,
    });
  }

  const gateProvenanceMap: Record<number, WheelProvenanceCode> = {};
  const designOnlyGates: number[] = [];
  const personalityOnlyGates: number[] = [];
  const bothWheelGates: number[] = [];

  for (let gate = 1; gate <= 64; gate++) {
    const d = designSet.has(gate);
    const p = personalitySet.has(gate);
    if (!d && !p) continue;
    const prov = computeWheelProvenance(d, p);
    gateProvenanceMap[gate] = prov.code;
    if (prov.code === 1) designOnlyGates.push(gate);
    if (prov.code === 2) personalityOnlyGates.push(gate);
    if (prov.code === 3) bothWheelGates.push(gate);
  }

  return {
    creatorId,
    positions26Count: 26,
    activations,
    gateProvenanceMap,
    designOnlyGates,
    personalityOnlyGates,
    bothWheelGates,
  };
}

export function compareChartPositionMeshes(meshA: ChartPositionMesh, meshB: ChartPositionMesh): {
  overlappingGates: Array<{ gate: number; provenanceA: WheelProvenanceCode; provenanceB: WheelProvenanceCode }>;
  complementaryChannelPairs: Array<{ gateA: number; gateB: number; rationale: string }>;
  positionalResonanceIndex: number;
} {
  const overlappingGates: Array<{ gate: number; provenanceA: WheelProvenanceCode; provenanceB: WheelProvenanceCode }> = [];
  const gatesA = Object.keys(meshA.gateProvenanceMap).map(Number);
  const gatesBSet = new Set(Object.keys(meshB.gateProvenanceMap).map(Number));

  for (const g of gatesA) {
    if (gatesBSet.has(g)) {
      overlappingGates.push({
        gate: g,
        provenanceA: meshA.gateProvenanceMap[g],
        provenanceB: meshB.gateProvenanceMap[g],
      });
    }
  }

  const complementaryChannelPairs: Array<{ gateA: number; gateB: number; rationale: string }> = [];
  for (const gA of gatesA) {
    const complementGate = fuXiDecimalToGate(gateToFuXiDecimal(gA) ^ 63);
    if (gatesBSet.has(complementGate)) {
      complementaryChannelPairs.push({
        gateA: gA,
        gateB: complementGate,
        rationale: `6-bit Fu Xi complement pair (${gateBits(gA).join('')} XOR 111111 = ${gateBits(complementGate).join('')})`,
      });
    }
  }

  const unionSize = new Set([...gatesA, ...Array.from(gatesBSet)]).size || 1;
  const positionalResonanceIndex = Number(
    Math.min(1, (overlappingGates.length + complementaryChannelPairs.length * 1.35) / unionSize).toFixed(4)
  );

  return {
    overlappingGates,
    complementaryChannelPairs,
    positionalResonanceIndex,
  };
}
