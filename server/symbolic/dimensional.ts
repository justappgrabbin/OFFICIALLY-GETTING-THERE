export type BlackBookDimension = 'Movement' | 'Evolution' | 'Being' | 'Design' | 'Space';

export interface DimensionSpecification {
  index: number;
  name: BlackBookDimension;
  groupLabel: string;
  contributingSource: 'Magnetic Monopole' | 'Design Crystal' | 'Personality Crystal' | 'Emergent Interplay';
  interrogative: 'Where' | 'What' | 'When' | 'Why' | 'Who';
  operation: 'transition' | 'transform' | 'instantiate' | 'structure' | 'integrate';
  seedGate: number;
  sense: 'Seeing' | 'Taste' | 'Touch' | 'Smell' | 'Hearing';
  meshRole: string;
  ichingSequence: string;
  chartMethod: string;
  sourceChain: readonly [string, string, string, string, string, string];
  humanParallel: readonly [string, string, string, string, string];
  wordingNotes: string;
}

export const BLACK_BOOK_DIMENSIONS: readonly DimensionSpecification[] = [
  {
    index: 0,
    name: 'Movement',
    groupLabel: 'Movement / Individuality',
    contributingSource: 'Magnetic Monopole',
    interrogative: 'Where',
    operation: 'transition',
    seedGate: 1,
    sense: 'Seeing',
    meshRole: 'knowledge',
    ichingSequence: 'reverse',
    chartMethod: 'Trajectory',
    sourceChain: ['Movement', 'Energy', 'Creation', 'Seeing', 'Landscape', 'Environment'],
    humanParallel: ['Activity', 'Reaction', 'Limitation', 'Perspective', 'Relation'],
    wordingNotes: 'Presents Individuality through the Magnetic Monopole; holds trajectory & placement locus.',
  },
  {
    index: 1,
    name: 'Evolution',
    groupLabel: 'Evolution / Mind',
    contributingSource: 'Personality Crystal',
    interrogative: 'What',
    operation: 'transform',
    seedGate: 2,
    sense: 'Taste',
    meshRole: 'causal',
    ichingSequence: 'Mawangdui',
    chartMethod: 'Sidereal',
    sourceChain: ['Evolution', 'Gravity', 'Memory', 'Taste', 'Love', 'Light'],
    humanParallel: ['Character', 'Separation', 'Nature', 'Integration', 'Spirit'],
    wordingNotes: 'Paired with Space through the Personality Crystal.',
  },
  {
    index: 2,
    name: 'Being',
    groupLabel: 'Being / Body',
    contributingSource: 'Design Crystal',
    interrogative: 'When',
    operation: 'instantiate',
    seedGate: 6,
    sense: 'Touch',
    meshRole: 'state',
    ichingSequence: 'Fuxi',
    chartMethod: 'Tropical',
    sourceChain: ['Being', 'Matter', 'Matter is', 'Touch', 'Sex', 'Survival'],
    humanParallel: ['Biology', 'Chemistry', 'Objectivity', 'Geometry', 'Trajectory'],
    wordingNotes: 'Paired with Design via the Design Crystal; preserves Chemistry/Objectivity/Geometry/Trajectory wording.',
  },
  {
    index: 3,
    name: 'Design',
    groupLabel: 'Design / Ego',
    contributingSource: 'Design Crystal',
    interrogative: 'Why',
    operation: 'structure',
    seedGate: 14,
    sense: 'Smell',
    meshRole: 'temporal',
    ichingSequence: 'King Wen',
    chartMethod: 'Draconic',
    sourceChain: ['Design', 'Structure', 'Progress', 'Smell', 'Life', 'Art'],
    humanParallel: ['Homo sapiens', 'Growth', 'Decay', 'Continuity', 'Manifestation'],
    wordingNotes: 'Paired with Being through the Design Crystal; houses structural decay/continuity.',
  },
  {
    index: 4,
    name: 'Space',
    groupLabel: 'Space / Personality',
    contributingSource: 'Personality Crystal',
    interrogative: 'Who',
    operation: 'integrate',
    seedGate: 20,
    sense: 'Hearing',
    meshRole: 'dependency',
    ichingSequence: 'complement',
    chartMethod: 'Emergent',
    sourceChain: ['Space', 'Form', 'Illusion', 'Hearing', 'Music', 'Freedom'],
    humanParallel: ['Type', 'Fantasy', 'Subjectivity', 'Rhythm', 'Timing'],
    wordingNotes: 'Carries recorded Space role conflict: Model A (first-class 5th perspective) vs Model B (emergent condition).',
  },
];

export const DIMENSION_SUBSTRUCTURES = {
  basePositions: 5,
  linePositions: 6,
  colorPositions: 6,
  tonePositions: 6,
} as const;

/**
 * Exact Section 12 & 13 Lazy BigInt Combinatorial Capacities & DMS Wheel Identity
 */
export const WHEEL_DMS_CONSTANTS = {
  wheelArcSeconds: 1_296_000, // 360°
  gateDegrees: 5,
  gateMinutes: 37,
  gateSeconds: 30,
  gateArcSeconds: 20_250, // 5°37′30″ = 5*3600 + 37*60 + 30
  gatesPerWheel: 64,
  lineArcSeconds: 3_375,
  colorArcSeconds: 562.5,
  toneArcSeconds: 93.75,
  base5ArcSeconds: 18.75,
  zodiacArcSeconds: 108_000, // 30°
  house8ArcSeconds: 162_000, // 45° per trigram house
  house12ArcSeconds: 108_000, // 30° Whole-Sign house
} as const;

export const BIGINT_ADDRESS_CAPACITIES = {
  singleLayer5Base: 64n * 6n * 6n * 6n * 5n, // 69,120n
  fiveLayerHexagram: 64n ** 5n, // 1,073,741,824n
  fiveLayerGcltWith5Base: (64n * 6n * 6n * 6n * 5n) * 69_120n, // 4,777,574,400n
  dmsZodiacFine5Base: 5n * 13n * 2n * 12n * 64n * 6n * 6n * 6n * 5n * 30n * 60n * 60n * 100n,
  section13Capacity12House: 5n * 26n * 12n * 64n * 6n * 6n * 6n * 5n * 30n * 60n * 60n * 100n * 12n, // 13,974,405,120,000,000n
  section13Capacity8House: 5n * 26n * 12n * 64n * 6n * 6n * 6n * 5n * 30n * 60n * 60n * 100n * 8n, // 9,316,270,080,000,000n
} as const;

export interface Section13CoordinateTuple {
  dimension: number; // 0..4 (5 dimensions)
  planetarySlot: number; // 0..25 (13×2 Design+Personality)
  zodiac: number; // 0..11 (12 zodiac signs)
  gate: number; // 0..63 (64 gates)
  line: number; // 0..5 (6 lines)
  color: number; // 0..5 (6 colors)
  tone: number; // 0..5 (6 tones)
  base: number; // 0..4 (strictly 5 bases; Base 6 is invalid)
  degree: number; // 0..29 (30 degrees within sign; 5°37′30″ gate span does not replace degree range)
  minute: number; // 0..59 (60 minutes)
  second: number; // 0..59 (60 seconds)
  arcCentisecond: number; // 0..99 (100 arc-second subdivisions)
  house: number; // 0..11 (12 houses) or 0..7 (8 houses)
  houseSideMode: '12-house' | '8-house';
}

export function encodeSection13BigInt(coord: Section13CoordinateTuple): bigint {
  const houseRadix = coord.houseSideMode === '8-house' ? 8n : 12n;
  const radices: Array<[string, number, bigint]> = [
    ['dimension', coord.dimension, 5n],
    ['planetarySlot', coord.planetarySlot, 26n],
    ['zodiac', coord.zodiac, 12n],
    ['gate', coord.gate, 64n],
    ['line', coord.line, 6n],
    ['color', coord.color, 6n],
    ['tone', coord.tone, 6n],
    ['base', coord.base, 5n],
    ['degree', coord.degree, 30n],
    ['minute', coord.minute, 60n],
    ['second', coord.second, 60n],
    ['arcCentisecond', coord.arcCentisecond, 100n],
    ['house', coord.house, houseRadix],
  ];
  let acc = 0n;
  for (const [name, val, radix] of radices) {
    if (!Number.isInteger(val)) {
      throw new RangeError(`Coordinate ${name} must be an integer, got ${String(val)}`);
    }
    const v = BigInt(val);
    if (v < 0n || v >= radix) {
      throw new RangeError(`Coordinate ${name}=${val} out of valid range 0..${Number(radix) - 1}`);
    }
    acc = acc * radix + v;
  }
  return acc;
}

export function decodeSection13BigInt(
  encoded: bigint,
  houseSideMode: '12-house' | '8-house' = '12-house'
): Section13CoordinateTuple {
  const max =
    houseSideMode === '8-house'
      ? BIGINT_ADDRESS_CAPACITIES.section13Capacity8House
      : BIGINT_ADDRESS_CAPACITIES.section13Capacity12House;
  if (encoded < 0n || encoded >= max) {
    throw new RangeError(`Encoded BigInt ${encoded.toString()} exceeds 5-base capacity ${max.toString()}`);
  }
  let n = encoded;
  const take = (radix: bigint): number => {
    const d = Number(n % radix);
    n /= radix;
    return d;
  };
  const house = take(houseSideMode === '8-house' ? 8n : 12n);
  const arcCentisecond = take(100n);
  const second = take(60n);
  const minute = take(60n);
  const degree = take(30n);
  const base = take(5n);
  const tone = take(6n);
  const color = take(6n);
  const line = take(6n);
  const gate = take(64n);
  const zodiac = take(12n);
  const planetarySlot = take(26n);
  const dimension = take(5n);
  return {
    dimension,
    planetarySlot,
    zodiac,
    gate,
    line,
    color,
    tone,
    base,
    degree,
    minute,
    second,
    arcCentisecond,
    house,
    houseSideMode,
  };
}

export function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export interface OrderedDimensionIntersection {
  outerIndex: number;
  innerIndex: number;
  outerDimension: BlackBookDimension;
  innerDimension: BlackBookDimension;
  relativeShiftD: number;
  orderedKey: string;
}

export function buildOrderedIntersection(outerIndex: number, innerIndex: number): OrderedDimensionIntersection {
  const outer = mod(outerIndex, 5);
  const inner = mod(innerIndex, 5);
  const d = mod(inner - outer, 5);
  const outerDimension = BLACK_BOOK_DIMENSIONS[outer].name;
  const innerDimension = BLACK_BOOK_DIMENSIONS[inner].name;
  return {
    outerIndex: outer,
    innerIndex: inner,
    outerDimension,
    innerDimension,
    relativeShiftD: d,
    orderedKey: `(${outerDimension},${innerDimension})@d=${d}`,
  };
}

export function buildAll25Intersections(): OrderedDimensionIntersection[] {
  const result: OrderedDimensionIntersection[] = [];
  for (let outer = 0; outer < 5; outer++) {
    for (let inner = 0; inner < 5; inner++) {
      result.push(buildOrderedIntersection(outer, inner));
    }
  }
  return result;
}

export function designFrameTransform(fromFrameA: number, toFrameB: number, x: number): number {
  return mod(x + fromFrameA - toFrameB, 5);
}

export type WheelProvenanceCode = 0 | 1 | 2 | 3;

export interface WheelProvenanceResult {
  code: WheelProvenanceCode;
  designActive: boolean;
  personalityActive: boolean;
  collapsedOr: boolean;
  label: 'inactive' | 'design-only' | 'personality-only' | 'both-wheels';
}

export function computeWheelProvenance(designActive: boolean, personalityActive: boolean): WheelProvenanceResult {
  const d = designActive ? 1 : 0;
  const p = personalityActive ? 1 : 0;
  const code = (d + 2 * p) as WheelProvenanceCode;
  const labels: Record<WheelProvenanceCode, WheelProvenanceResult['label']> = {
    0: 'inactive',
    1: 'design-only',
    2: 'personality-only',
    3: 'both-wheels',
  };
  return {
    code,
    designActive,
    personalityActive,
    collapsedOr: Boolean(d || p),
    label: labels[code],
  };
}

export function stepSequentialA(a: number, b: number): [number, number] {
  return [b & 1, b & 1];
}

export function stepSequentialB(a: number, _b: number): [number, number] {
  return [a & 1, 1 - (a & 1)];
}

export function stepSimultaneousF(a: number, b: number): [number, number] {
  return [b & 1, 1 - (a & 1)];
}

export interface MathVerificationSuiteReport {
  totalChecks: number;
  passedChecks: number;
  failedChecks: number;
  allPassed: boolean;
  breakdown: {
    signedCoordinateAndComplementChecks: { total: number; passed: number };
    orderedModularAdditionAndPairChecks: { total: number; passed: number };
    sixBitReversibleXorChecks: { total: number; passed: number };
    relativePositionAndFrameInvarianceChecks: { total: number; passed: number };
    sequentialVsSimultaneousOrbitPassed: boolean;
    gate16ProvenancePassed: boolean;
    designCandidateTransformPassed: boolean;
    section13BigIntRoundTripPassed: boolean;
    dms360WheelIdentityPassed: boolean;
  };
  section13Stats: {
    capacity12House: string;
    capacity8House: string;
    singleLayer5Base: string;
    fiveLayerHexagram: string;
    gateSpanArcSeconds: number;
    wheelTotalArcSeconds: number;
  };
  witnessSamples: {
    simultaneousOrbit: Array<[number, number]>;
    sequentialBFollowsA: Array<[number, number]>;
    gate16FourStates: WheelProvenanceResult[];
    throatEncoding: [number, number];
    gCenterEncoding: [number, number];
    solarPlexusEncoding: [number, number];
    section13RoundTripSample12H: string;
    section13RoundTripSample8H: string;
  };
}

export function encodeSignedZ10(n: number): [number, number] {
  if (!Number.isInteger(n) || n < -4 || n > 5) {
    throw new RangeError(`Expected integer in [-4..+5], got ${n}`);
  }
  return [mod(n, 5), mod(n, 2)];
}

export function decodeSignedZ10(r: number, b: number): number {
  return mod(6 * r + 5 * b + 4, 10) - 4;
}

export function runMovementMathVerificationSuite(): MathVerificationSuiteReport {
  let signedPassed = 0;
  const signedTotal = 10;
  for (let n = -4; n <= 5; n++) {
    const [r, b] = encodeSignedZ10(n);
    const decoded = decodeSignedZ10(r, b);
    const comp = mod(n + 5 + 4, 10) - 4;
    const [rComp, bComp] = encodeSignedZ10(comp);
    if (decoded === n && rComp === r && bComp === 1 - b) {
      signedPassed++;
    }
  }

  let modAddPassed = 0;
  const modAddTotal = 100;
  for (let a = -4; a <= 5; a++) {
    for (let b = -4; b <= 5; b++) {
      const [ra, ba] = encodeSignedZ10(a);
      const [rb, bb] = encodeSignedZ10(b);
      const direct = mod(a + b + 4, 10) - 4;
      const viaProduct = decodeSignedZ10(mod(ra + rb, 5), mod(ba + bb, 2));
      if (direct === viaProduct) {
        modAddPassed++;
      }
    }
  }

  const intersections = buildAll25Intersections();
  const uniqueOrderedKeys = new Set(intersections.map((i) => i.orderedKey));

  let xorPassed = 0;
  const xorTotal = 4096;
  for (let a = 0; a < 64; a++) {
    for (let b = 0; b < 64; b++) {
      const encrypted = a ^ b;
      const recovered = encrypted ^ b;
      if (recovered === a && (a ^ a) === 0) {
        xorPassed++;
      }
    }
  }

  let relPassed = 0;
  const relTotal = 125;
  for (let outer = 0; outer < 5; outer++) {
    for (let inner = 0; inner < 5; inner++) {
      for (let shift = 0; shift < 5; shift++) {
        const dOriginal = mod(inner - outer, 5);
        const outerShifted = mod(outer + shift, 5);
        const innerShifted = mod(inner + shift, 5);
        const dShifted = mod(innerShifted - outerShifted, 5);
        const composed = designFrameTransform(inner, shift, designFrameTransform(outer, inner, shift));
        const directFrame = designFrameTransform(outer, shift, shift);
        if (dOriginal === dShifted && composed === directFrame) {
          relPassed++;
        }
      }
    }
  }

  const orbit: Array<[number, number]> = [[0, 0]];
  let cur: [number, number] = [0, 0];
  for (let i = 0; i < 4; i++) {
    cur = stepSimultaneousF(cur[0], cur[1]);
    orbit.push(cur);
  }
  const seqTrace: Array<[number, number]> = [];
  for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
    const afterA = stepSequentialA(a, b);
    const afterB = stepSequentialB(afterA[0], afterA[1]);
    seqTrace.push(afterB);
  }
  const simultaneousOrbitPassed =
    orbit[0][0] === 0 && orbit[0][1] === 0 &&
    orbit[1][0] === 0 && orbit[1][1] === 1 &&
    orbit[2][0] === 1 && orbit[2][1] === 1 &&
    orbit[3][0] === 1 && orbit[3][1] === 0 &&
    orbit[4][0] === 0 && orbit[4][1] === 0 &&
    !(seqTrace[0][0] === 0 && seqTrace[0][1] === 1 && seqTrace[1][0] === 1 && seqTrace[1][1] === 1);

  const gate16States: WheelProvenanceResult[] = [
    computeWheelProvenance(false, false),
    computeWheelProvenance(true, false),
    computeWheelProvenance(false, true),
    computeWheelProvenance(true, true),
  ];
  const gate16Passed =
    gate16States.map((s) => s.code).join(',') === '0,1,2,3' &&
    gate16States[1].collapsedOr === true &&
    gate16States[2].collapsedOr === true &&
    gate16States[1].code !== gate16States[2].code;

  let designTransformOk = true;
  for (let a = 0; a < 5; a++) {
    for (let x = 0; x < 5; x++) {
      if (designFrameTransform(a, a, x) !== x) designTransformOk = false;
      for (let b = 0; b < 5; b++) {
        if (designFrameTransform(b, a, designFrameTransform(a, b, x)) !== x) designTransformOk = false;
      }
    }
  }

  // Section 13 DMS + BigInt round-trips (exceeding Number.MAX_SAFE_INTEGER)
  const gateSpanCheck =
    (WHEEL_DMS_CONSTANTS.gateDegrees * 3600 +
      WHEEL_DMS_CONSTANTS.gateMinutes * 60 +
      WHEEL_DMS_CONSTANTS.gateSeconds) === WHEEL_DMS_CONSTANTS.gateArcSeconds &&
    WHEEL_DMS_CONSTANTS.gateArcSeconds * WHEEL_DMS_CONSTANTS.gatesPerWheel === WHEEL_DMS_CONSTANTS.wheelArcSeconds;

  const sample12: Section13CoordinateTuple = {
    dimension: 4,
    planetarySlot: 25,
    zodiac: 11,
    gate: 63,
    line: 5,
    color: 5,
    tone: 5,
    base: 4,
    degree: 29,
    minute: 59,
    second: 59,
    arcCentisecond: 99,
    house: 11,
    houseSideMode: '12-house',
  };
  const encoded12 = encodeSection13BigInt(sample12);
  const decoded12 = decodeSection13BigInt(encoded12, '12-house');
  const sample8: Section13CoordinateTuple = { ...sample12, house: 7, houseSideMode: '8-house' };
  const encoded8 = encodeSection13BigInt(sample8);
  const decoded8 = decodeSection13BigInt(encoded8, '8-house');

  // Verify Base 6 (0-indexed base: 5) is strictly rejected
  let base6Rejected = false;
  try {
    encodeSection13BigInt({ ...sample12, base: 5 });
  } catch {
    base6Rejected = true;
  }

  const section13BigIntRoundTripPassed =
    BIGINT_ADDRESS_CAPACITIES.section13Capacity12House === 13_974_405_120_000_000n &&
    BIGINT_ADDRESS_CAPACITIES.section13Capacity8House === 9_316_270_080_000_000n &&
    BIGINT_ADDRESS_CAPACITIES.singleLayer5Base === 69_120n &&
    BIGINT_ADDRESS_CAPACITIES.fiveLayerHexagram === 1_073_741_824n &&
    encoded12 === BIGINT_ADDRESS_CAPACITIES.section13Capacity12House - 1n &&
    encoded8 === BIGINT_ADDRESS_CAPACITIES.section13Capacity8House - 1n &&
    decoded12.base === 4 &&
    decoded12.planetarySlot === 25 &&
    decoded8.house === 7 &&
    base6Rejected;

  const totalChecks = signedTotal + modAddTotal + xorTotal + relTotal; // 4331
  const passedChecks = signedPassed + modAddPassed + xorPassed + relPassed;
  const extraValid =
    uniqueOrderedKeys.size === 25 &&
    simultaneousOrbitPassed &&
    gate16Passed &&
    designTransformOk &&
    section13BigIntRoundTripPassed &&
    gateSpanCheck;

  return {
    totalChecks,
    passedChecks,
    failedChecks: totalChecks - passedChecks,
    allPassed: passedChecks === totalChecks && extraValid,
    breakdown: {
      signedCoordinateAndComplementChecks: { total: signedTotal, passed: signedPassed },
      orderedModularAdditionAndPairChecks: { total: modAddTotal, passed: modAddPassed },
      sixBitReversibleXorChecks: { total: xorTotal, passed: xorPassed },
      relativePositionAndFrameInvarianceChecks: { total: relTotal, passed: relPassed },
      sequentialVsSimultaneousOrbitPassed: simultaneousOrbitPassed,
      gate16ProvenancePassed: gate16Passed,
      designCandidateTransformPassed: designTransformOk,
      section13BigIntRoundTripPassed,
      dms360WheelIdentityPassed: gateSpanCheck,
    },
    section13Stats: {
      capacity12House: BIGINT_ADDRESS_CAPACITIES.section13Capacity12House.toString(),
      capacity8House: BIGINT_ADDRESS_CAPACITIES.section13Capacity8House.toString(),
      singleLayer5Base: BIGINT_ADDRESS_CAPACITIES.singleLayer5Base.toString(),
      fiveLayerHexagram: BIGINT_ADDRESS_CAPACITIES.fiveLayerHexagram.toString(),
      gateSpanArcSeconds: WHEEL_DMS_CONSTANTS.gateArcSeconds,
      wheelTotalArcSeconds: WHEEL_DMS_CONSTANTS.wheelArcSeconds,
    },
    witnessSamples: {
      simultaneousOrbit: orbit,
      sequentialBFollowsA: seqTrace,
      gate16FourStates: gate16States,
      throatEncoding: encodeSignedZ10(0),
      gCenterEncoding: encodeSignedZ10(5),
      solarPlexusEncoding: encodeSignedZ10(-4),
      section13RoundTripSample12H: encoded12.toString(),
      section13RoundTripSample8H: encoded8.toString(),
    },
  };
}
