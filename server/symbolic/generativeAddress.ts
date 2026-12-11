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

/**
 * Adapted with provenance from justappgrabbin/Generative-address-system
 * (pinned SHA ce1704d5d53d5729b499463f7eeaf5dcd5091550):
 *   - addressing.js (KING_WEN_TO_FUXI_DECIMAL, gateBits, gateFromBits, DMS arc-second codec)
 *   - merged/kingwen.js (64 hexagram names)
 *   - generative-grammar.js (12-slot canon grammar)
 *   - coordinate_engine.js (BigInt lazy encoding)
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
  const zodiac = Math.floor(a / WHEEL_DMS_CONSTANTS.zodiacArcSeconds) + 1; // 1..12
  const house8 = Math.floor(a / WHEEL_DMS_CONSTANTS.house8ArcSeconds) + 1; // 1..8
  const house12 = zodiac; // Whole Sign baseline 1..12
  return {
    gate,
    hexagramName: KING_WEN_HEXAGRAM_NAMES[gate - 1],
    fuxiBits: gateBits(gate),
    line,
    color,
    tone,
    base,
    base5: base,
    degree,
    signDegree,
    minute,
    second,
    arcSecond: a,
    zodiac,
    house8,
    house12,
  };
}

export const CANONICAL_AXES = ['Vertical', 'Horizontal', 'Diagonal'] as const;
export type CanonicalAxis = (typeof CANONICAL_AXES)[number];

export const PLANETARY_BODIES = [
  'Sun',
  'Earth',
  'North Node',
  'South Node',
  'Moon',
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
  'Pluto',
] as const;

export const CANONICAL_CARDINALITIES = {
  planetary: 13,
  planetaryDualSides: 26, // 13×2 Design + Personality
  dimension: 5,
  gate: 64,
  line: 6,
  color: 6,
  tone: 6,
  base: 5,
  degree: {
    kind: '0-29 sign degree (distinct from 5°37′30″ gate span)',
    bands: 5,
    subdivisions: 29,
    signDegrees: 30,
    gateSpan: { degrees: 5, minutes: 37, seconds: 30 },
  },
  minute: 60,
  second: 60,
  arcUnit: 100, // 0..99 fine arc-second subdivision
  zodiac: 12,
  houseDual: { wholeSign: 12, trigram: 8 },
} as const;

export const TOTAL_FINE_UNITS = 64 * 6 * 6 * 6 * 5 * 99; // 6,842,880

export interface CanonicalDegree {
  band: number; // 1..5
  subdivision: number; // 1..29
  signDegree0To29: number; // 0..29
  structure: string;
}

export interface CanonicalArcAxis {
  arcUnit: number; // 0..99
  axis: CanonicalAxis;
}

export interface CanonicalGasAddress {
  planetary: number; // 1..13
  wheelSide: 'Design' | 'Personality';
  dimension: BlackBookDimension;
  gate: number; // 1..64
  line: number; // 1..6
  color: number; // 1..6
  tone: number; // 1..6
  base: number; // strictly 1..5 (Base 6 is invalid)
  baseConvention: '5-base';
  degree: CanonicalDegree;
  minute: number; // 0..59
  second: number; // 0..59
  arcAxis: CanonicalArcAxis;
  zodiac: number; // 1..12
  house: number; // 1..12 or 1..8
  houseSideMode: '12-house' | '8-house';
}

export interface ResolvedGasEnvelope {
  authorityMode: 'computational-coordinate' | 'creator-authoritative';
  intrinsicSemanticClaim: boolean;
  canonicalKey: string;
  grammar12SlotSentence: string;
  lazyBigInt12House: string;
  lazyBigInt8House: string;
  fineIndex: number;
  fineProjectionNote: string;
  contentSha256: string;
  address: CanonicalGasAddress;
}

function assertIntRange(name: string, value: number, min: number, max: number): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(`${name} out of range: expected integer ${min}..${max}, got ${String(value)}`);
  }
}

export function validateCanonicalGasAddress(address: CanonicalGasAddress): true {
  assertIntRange('planetary', address.planetary, 1, 13);
  if (!BLACK_BOOK_DIMENSIONS.some((d) => d.name === address.dimension)) {
    throw new RangeError(`dimension out of range: ${String(address.dimension)}`);
  }
  assertIntRange('gate', address.gate, 1, 64);
  assertIntRange('line', address.line, 1, 6);
  assertIntRange('color', address.color, 1, 6);
  assertIntRange('tone', address.tone, 1, 6);
  if (String((address as { baseConvention?: unknown }).baseConvention ?? '5-base') !== '5-base') {
    throw new RangeError('Only 5-base addressing is valid. Six-base mode is retired and rejected.');
  }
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

function fnv1a32(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function takeBig(n: bigint, radix: number): { digit: number; rest: bigint } {
  const r = BigInt(radix);
  return { digit: Number(n % r), rest: n / r };
}

export function resolveComputationalGasAddress(input: {
  name: string;
  content: string;
  executionSummary?: string;
  houseSideMode?: '12-house' | '8-house';
  authoritativeOverride?: Partial<CanonicalGasAddress>;
}): ResolvedGasEnvelope {
  if (
    input.authoritativeOverride &&
    ((input.authoritativeOverride as { baseConvention?: unknown }).baseConvention === '6-base' ||
      input.authoritativeOverride.base === 6)
  ) {
    throw new RangeError('Base 6 is invalid in the canonical 5-base Generative Address System.');
  }
  const contentSha256 = crypto.createHash('sha256').update(input.content).digest('hex');
  const baseConvention: '5-base' = '5-base';
  const houseSideMode = input.houseSideMode ?? '12-house';
  const seedPayload = JSON.stringify({
    name: input.name,
    contentLen: input.content.length,
    executionSummary: input.executionSummary ?? null,
    contentSha256,
  });

  const hA = BigInt(fnv1a32(`A:${seedPayload}`));
  const hB = BigInt(fnv1a32(`B:${seedPayload}`));
  const hC = BigInt(fnv1a32(`C:${seedPayload}`));
  const hD = BigInt(fnv1a32(`D:${seedPayload}`));
  let n = (hA << 96n) | (hB << 64n) | (hC << 32n) | hD;

  const houseRadix = houseSideMode === '8-house' ? 8 : 12;
  const baseRadix = 5;
  let x = takeBig(n, houseRadix); const house = x.digit + 1; n = x.rest;
  x = takeBig(n, 12); const zodiac = x.digit + 1; n = x.rest;
  x = takeBig(n, 100); const arcUnit = x.digit; n = x.rest;
  x = takeBig(n, 60); const second = x.digit; n = x.rest;
  x = takeBig(n, 60); const minute = x.digit; n = x.rest;
  x = takeBig(n, 30); const signDegree0To29 = x.digit; n = x.rest;
  x = takeBig(n, 29); const degreeSub = x.digit + 1; n = x.rest;
  x = takeBig(n, 5); const degreeBand = x.digit + 1; n = x.rest;
  x = takeBig(n, baseRadix); const base = x.digit + 1; n = x.rest;
  x = takeBig(n, 6); const tone = x.digit + 1; n = x.rest;
  x = takeBig(n, 6); const color = x.digit + 1; n = x.rest;
  x = takeBig(n, 6); const line = x.digit + 1; n = x.rest;
  x = takeBig(n, 64); const gate = x.digit + 1; n = x.rest;
  x = takeBig(n, 5); const dimIdx = x.digit; n = x.rest;
  x = takeBig(n, 26); const slot26 = x.digit;
  const planetary = (slot26 % 13) + 1;
  const wheelSide: 'Design' | 'Personality' = slot26 < 13 ? 'Design' : 'Personality';

  const computed: CanonicalGasAddress = {
    planetary,
    wheelSide,
    dimension: BLACK_BOOK_DIMENSIONS[dimIdx].name,
    gate,
    line,
    color,
    tone,
    base,
    baseConvention,
    degree: {
      band: degreeBand,
      subdivision: degreeSub,
      signDegree0To29,
      structure: '5°37′30″ gate-span / 0–29 sign degree',
    },
    minute,
    second,
    arcAxis: {
      arcUnit,
      axis: CANONICAL_AXES[arcUnit % 3],
    },
    zodiac,
    house,
    houseSideMode,
  };

  const hasOverride = Boolean(input.authoritativeOverride && Object.keys(input.authoritativeOverride).length > 0);
  const address: CanonicalGasAddress = hasOverride
    ? {
        ...computed,
        ...input.authoritativeOverride,
        degree: input.authoritativeOverride?.degree ?? computed.degree,
        arcAxis: input.authoritativeOverride?.arcAxis ?? computed.arcAxis,
      }
    : computed;

  validateCanonicalGasAddress(address);

  const dimSpec = BLACK_BOOK_DIMENSIONS.find((d) => d.name === address.dimension) ?? BLACK_BOOK_DIMENSIONS[0];
  const hexName = KING_WEN_HEXAGRAM_NAMES[address.gate - 1];
  const fuxi = gateBits(address.gate).join('');
  const planetName = PLANETARY_BODIES[address.planetary - 1];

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
    house: ((address.house - 1) % 12),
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
    house: ((address.house - 1) % 8),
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

  const grammar12SlotSentence = `[${dimSpec.name}:${dimSpec.interrogative}] ${address.wheelSide} ${planetName} in Z${address.zodiac} H${address.house}(/${address.houseSideMode}) · Gate ${address.gate} "${hexName}" L${address.line}.C${address.color}.T${address.tone}.B${address.base} [${address.arcAxis.axis}] · Yijing[${fuxi}]`;

  return {
    authorityMode: hasOverride ? 'creator-authoritative' : 'computational-coordinate',
    intrinsicSemanticClaim: false,
    canonicalKey: formatCanonicalGasKey(address),
    grammar12SlotSentence,
    lazyBigInt12House: `${lazy12.toString()} / ${BIGINT_ADDRESS_CAPACITIES.section13Capacity12House.toString()}`,
    lazyBigInt8House: `${lazy8.toString()} / ${BIGINT_ADDRESS_CAPACITIES.section13Capacity8House.toString()}`,
    fineIndex,
    fineProjectionNote: `6-field 5-base projection (${fineIndex} / ${TOTAL_FINE_UNITS - 1}); lazy BigInt preserves full 5×13×2×12×64×6×6×6×5×30×60×60×100×{12|8} spine.`,
    contentSha256,
    address,
  };
}

export interface ChartGateActivation {
  planetaryIndex: number; // 1..13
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
    const hD = fnv1a32(`D:${i}:${seed}`);
    const hP = fnv1a32(`P:${i}:${seed}`);
    const designGate = (hD % 64) + 1;
    const designLine = ((hD >>> 6) % 6) + 1;
    const personalityGate = (hP % 64) + 1;
    const personalityLine = ((hP >>> 6) % 6) + 1;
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
    const prov = computeWheelProvenance(designSet.has(gate), personalitySet.has(gate));
    if (prov.code !== 0) {
      gateProvenanceMap[gate] = prov.code;
      if (prov.code === 1) designOnlyGates.push(gate);
      else if (prov.code === 2) personalityOnlyGates.push(gate);
      else if (prov.code === 3) bothWheelGates.push(gate);
    }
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
  sharedBothWheelGates: number[];
  electromagneticPairs: Array<{ gateA: number; provA: WheelProvenanceCode; gateB: number; provB: WheelProvenanceCode; relation: string }>;
  positionCouplingScore: number;
} {
  const sharedBothWheelGates: number[] = [];
  const electromagneticPairs: Array<{ gateA: number; provA: WheelProvenanceCode; gateB: number; provB: WheelProvenanceCode; relation: string }> = [];

  for (let g = 1; g <= 64; g++) {
    const a = meshA.gateProvenanceMap[g] ?? 0;
    const b = meshB.gateProvenanceMap[g] ?? 0;
    if (a > 0 && b > 0) {
      if (a === 3 && b === 3) sharedBothWheelGates.push(g);
      if (a !== b) {
        electromagneticPairs.push({
          gateA: g,
          provA: a,
          gateB: g,
          provB: b,
          relation: `Wheel-asymmetric resonance on Gate ${g} (A:${a} vs B:${b})`,
        });
      }
    }
  }

  const unionCount = new Set([
    ...Object.keys(meshA.gateProvenanceMap),
    ...Object.keys(meshB.gateProvenanceMap),
  ]).size;
  const overlapCount = Object.keys(meshA.gateProvenanceMap).filter((g) => Boolean(meshB.gateProvenanceMap[Number(g)])).length;
  const positionCouplingScore = unionCount > 0 ? Number((overlapCount / unionCount).toFixed(4)) : 0;

  return {
    sharedBothWheelGates,
    electromagneticPairs: electromagneticPairs.slice(0, 12),
    positionCouplingScore,
  };
}
