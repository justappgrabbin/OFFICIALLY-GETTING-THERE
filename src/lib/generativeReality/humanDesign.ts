export type ChartSystem =
  | 'tropical'
  | 'trueSidereal'
  | 'faganBradley'
  | 'draconicMean'
  | 'draconicTrue';

export type CenterId =
  | 'head'
  | 'ajna'
  | 'throat'
  | 'g'
  | 'heart'
  | 'sacral'
  | 'solar'
  | 'spleen'
  | 'root';

export type AuraType =
  | 'Manifestor'
  | 'Generator'
  | 'Manifesting Generator'
  | 'Projector'
  | 'Reflector';

export type AuthorityType =
  | 'Emotional'
  | 'Sacral'
  | 'Splenic'
  | 'Ego Manifested'
  | 'Ego Projected'
  | 'Self-Projected'
  | 'Environmental'
  | 'Lunar';

export type DefinitionType =
  | 'No Definition'
  | 'Single Definition'
  | 'Split Definition'
  | 'Triple Split'
  | 'Quadruple Split';

export interface BirthInput {
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  location: string;
  utcOffset: number; // hours, e.g. -5
}

export interface GateActivation {
  planet: string;
  gate: number;
  line: number;
  longitude: number;
  isDesign: boolean;
}

export interface ChannelDef {
  id: string;
  gateA: number;
  gateB: number;
  centerA: CenterId;
  centerB: CenterId;
  name: string;
  circuit: 'Individual' | 'Tribal' | 'Collective';
  emergentCapability: string;
  emergentDescription: string;
}

export interface SingleChartResult {
  system: ChartSystem;
  label: string;
  pillarFocus: 'Mind' | 'Body' | 'Ego' | 'Individuality';
  auraType: AuraType;
  strategy: string;
  signature: string;
  notSelf: string;
  authority: AuthorityType;
  profile: string;
  definition: DefinitionType;
  definedCenters: CenterId[];
  undefinedCenters: CenterId[];
  activeChannels: ChannelDef[];
  personalityGates: GateActivation[];
  designGates: GateActivation[];
  allGateNumbers: number[];
  incarnationCross: string;
}

export interface FourPillarSynthesis {
  mind: {
    score: number;
    lens: ChartSystem;
    summary: string;
    keyGates: number[];
  };
  body: {
    score: number;
    lens: ChartSystem;
    summary: string;
    keyGates: number[];
  };
  ego: {
    score: number;
    lens: ChartSystem;
    summary: string;
    keyGates: number[];
  };
  individuality: {
    score: number;
    lens: ChartSystem;
    summary: string;
    keyGates: number[];
  };
  decentralizedFingerprint: string;
  conditioningThemes: string[];
  roleModelDirectives: string[];
}

export interface CompleteHumanDesignProfile {
  birth: BirthInput;
  charts: Record<ChartSystem, SingleChartResult>;
  pillars: FourPillarSynthesis;
}

export const CENTER_META: Record<
  CenterId,
  { name: string; domain: string; definedGift: string; undefinedLesson: string; color: string }
> = {
  head: {
    name: 'Head',
    domain: 'Inspiration & Inquiry',
    definedGift: 'Consistent mental inspiration and original questioning.',
    undefinedLesson: 'Release the pressure to answer everyone else’s questions.',
    color: '#D8B45A',
  },
  ajna: {
    name: 'Ajna',
    domain: 'Conceptualization',
    definedGift: 'Fixed, reliable cognitive architecture and conceptual clarity.',
    undefinedLesson: 'Stay fluid with perspectives rather than pretending to be certain.',
    color: '#5C9E7E',
  },
  throat: {
    name: 'Throat',
    domain: 'Manifestation & Voice',
    definedGift: 'Consistent voice and capacity to translate energy into action.',
    undefinedLesson: 'Speak when invited or recognized rather than forcing attention.',
    color: '#A67C58',
  },
  g: {
    name: 'G-Center',
    domain: 'Identity & Direction',
    definedGift: 'Magnetic inner compass of love, identity, and life trajectory.',
    undefinedLesson: 'Choose healthy environments; your place shapes who you meet.',
    color: '#DFB14B',
  },
  heart: {
    name: 'Heart / Ego',
    domain: 'Willpower & Material Value',
    definedGift: 'Sustainable willpower, promise-keeping, and material reciprocity.',
    undefinedLesson: 'You have nothing to prove; never over-commit to earn worth.',
    color: '#C85545',
  },
  sacral: {
    name: 'Sacral',
    domain: 'Life Force & Vitality',
    definedGift: 'Deep generative stamina and unmistakable gut-level yes/no response.',
    undefinedLesson: 'Know when enough is enough; discharge borrowed energy before rest.',
    color: '#CC583D',
  },
  solar: {
    name: 'Solar Plexus',
    domain: 'Emotional Wave',
    definedGift: 'Rich emotional depth and relational nuance across the wave.',
    undefinedLesson: 'Do not absorb or smooth over other people’s emotional storms.',
    color: '#B87A4B',
  },
  spleen: {
    name: 'Spleen',
    domain: 'Intuition & Wellbeing',
    definedGift: 'Spontaneous in-the-now survival instinct and somatic radar.',
    undefinedLesson: 'Let go of habits, spaces, or dynamics that are no longer healthy.',
    color: '#8D6F52',
  },
  root: {
    name: 'Root',
    domain: 'Adrenaline & Momentum',
    definedGift: 'Grounded pulse for handling stress and initiating cycles on time.',
    undefinedLesson: 'Resist hurrying just to escape external urgency.',
    color: '#7E5E4F',
  },
};

// Exact 64-gate Rave Mandala wheel starting at Gate 41 (302°00' = 2° Aquarius)
export const RAVE_WHEEL_GATES: number[] = [
  41, 19, 13, 49, 30, 55, 37, 63, 22, 36, 25, 17, 21, 51, 42, 3,
  27, 24, 2, 23, 8, 20, 16, 35, 45, 12, 15, 52, 39, 53, 62, 56,
  31, 33, 7, 4, 29, 59, 40, 64, 47, 6, 46, 18, 48, 57, 32, 50,
  28, 44, 1, 43, 14, 34, 9, 5, 26, 11, 10, 58, 38, 54, 61, 60,
];

export const CHANNELS: ChannelDef[] = [
  { id: '64-47', gateA: 64, gateB: 47, centerA: 'head', centerB: 'ajna', name: 'Abstraction', circuit: 'Collective', emergentCapability: 'Pattern Archive', emergentDescription: 'Turns raw past experiences into coherent visual blueprints for the community.' },
  { id: '61-24', gateA: 61, gateB: 24, centerA: 'head', centerB: 'ajna', name: 'Awareness', circuit: 'Individual', emergentCapability: 'Mystery Decoding', emergentDescription: 'Transforms subtle anomalies into resonant breakthroughs.' },
  { id: '63-4', gateA: 63, gateB: 4, centerA: 'head', centerB: 'ajna', name: 'Logic', circuit: 'Collective', emergentCapability: 'Probability Calibration', emergentDescription: 'Tests hypothetical futures with empirical rigor.' },
  { id: '17-62', gateA: 17, gateB: 62, centerA: 'ajna', centerB: 'throat', name: 'Acceptance', circuit: 'Collective', emergentCapability: 'Architectural Blueprint', emergentDescription: 'Organizes complex civic systems into articulate step-by-step plans.' },
  { id: '43-23', gateA: 43, gateB: 23, centerA: 'ajna', centerB: 'throat', name: 'Structuring', circuit: 'Individual', emergentCapability: 'Mutative Insight', emergentDescription: 'Articulates unprecedented frameworks that shift collective thinking.' },
  { id: '11-56', gateA: 11, gateB: 56, centerA: 'ajna', centerB: 'throat', name: 'Curiosity', circuit: 'Collective', emergentCapability: 'Living Chronicle', emergentDescription: 'Weaves community history into unforgettable parabolic stories.' },
  { id: '16-48', gateA: 16, gateB: 48, centerA: 'throat', centerB: 'spleen', name: 'The Wavelength', circuit: 'Collective', emergentCapability: 'Master Craftsmanship', emergentDescription: 'Pairs deep technical mastery with enthusiastic public demonstration.' },
  { id: '20-57', gateA: 20, gateB: 57, centerA: 'throat', centerB: 'spleen', name: 'The Brainwave', circuit: 'Individual', emergentCapability: 'Present-Moment Clarity', emergentDescription: 'Voices razor-sharp intuitive awareness exactly when danger or opportunity arrives.' },
  { id: '20-34', gateA: 20, gateB: 34, centerA: 'throat', centerB: 'sacral', name: 'Charisma', circuit: 'Individual', emergentCapability: 'Kinetic Flow Pavilion', emergentDescription: 'Generates high-output building momentum when authentically engaged.' },
  { id: '20-10', gateA: 20, gateB: 10, centerA: 'throat', centerB: 'g', name: 'Awakening', circuit: 'Individual', emergentCapability: 'Authentic Presence', emergentDescription: 'Models unapologetic self-trust in real time.' },
  { id: '31-7', gateA: 31, gateB: 7, centerA: 'throat', centerB: 'g', name: 'The Alpha', circuit: 'Collective', emergentCapability: 'Democratic Stewardship', emergentDescription: 'Aligns collective direction through earned recognition and clear vision.' },
  { id: '8-1', gateA: 8, gateB: 1, centerA: 'throat', centerB: 'g', name: 'Inspiration', circuit: 'Individual', emergentCapability: 'Creative Beacon', emergentDescription: 'Elevates original expression into a cultural signal that inspires neighbors.' },
  { id: '33-13', gateA: 33, gateB: 13, centerA: 'throat', centerB: 'g', name: 'The Prodigal', circuit: 'Collective', emergentCapability: 'Wisdom Council', emergentDescription: 'Harvests shared lessons from lived cycles to guide newcomers.' },
  { id: '45-21', gateA: 45, gateB: 21, centerA: 'throat', centerB: 'heart', name: 'Money Line', circuit: 'Tribal', emergentCapability: 'Resource Commons', emergentDescription: 'Stewards communal materials and fair stewardship across pavilions.' },
  { id: '12-22', gateA: 12, gateB: 22, centerA: 'throat', centerB: 'solar', name: 'Openness', circuit: 'Individual', emergentCapability: 'Harmonic Resonance', emergentDescription: 'Transmits social grace and emotional artistry when the mood aligns.' },
  { id: '35-36', gateA: 35, gateB: 36, centerA: 'throat', centerB: 'solar', name: 'Transitoriness', circuit: 'Collective', emergentCapability: 'Frontier Expedition', emergentDescription: 'Turns emotional crisis into transformative experiential wisdom.' },
  { id: '10-34', gateA: 10, gateB: 34, centerA: 'g', centerB: 'sacral', name: 'Exploration', circuit: 'Individual', emergentCapability: 'Sovereign Conviction', emergentDescription: 'Empowers agents to follow their personal path with resilient vitality.' },
  { id: '10-57', gateA: 10, gateB: 57, centerA: 'g', centerB: 'spleen', name: 'Perfected Form', circuit: 'Individual', emergentCapability: 'Spatial Harmony', emergentDescription: 'Shapes architecture and movement for instinctive aesthetic balance.' },
  { id: '25-51', gateA: 25, gateB: 51, centerA: 'g', centerB: 'heart', name: 'Initiation', circuit: 'Individual', emergentCapability: 'Courageous Leap', emergentDescription: 'Catalyzes breakthroughs into uncharted territory with centered grace.' },
  { id: '15-5', gateA: 15, gateB: 5, centerA: 'g', centerB: 'sacral', name: 'Rhythm', circuit: 'Collective', emergentCapability: 'Ecosystem Cadence', emergentDescription: 'Synchronizes daily neighborhood routines with natural vitality cycles.' },
  { id: '2-14', gateA: 2, gateB: 14, centerA: 'g', centerB: 'sacral', name: 'The Beat', circuit: 'Individual', emergentCapability: 'Generative Alchemy', emergentDescription: 'Channels abundant creative resources directly toward meaningful purpose.' },
  { id: '46-29', gateA: 46, gateB: 29, centerA: 'g', centerB: 'sacral', name: 'Discovery', circuit: 'Collective', emergentCapability: 'Serendipity Field', emergentDescription: 'Commits wholeheartedly to cycles that yield unexpected breakthroughs.' },
  { id: '26-44', gateA: 26, gateB: 44, centerA: 'heart', centerB: 'spleen', name: 'Surrender', circuit: 'Tribal', emergentCapability: 'Pattern Exchange', emergentDescription: 'Matches innate talent with tribal needs through refined transmission.' },
  { id: '40-37', gateA: 40, gateB: 37, centerA: 'heart', centerB: 'solar', name: 'Community', circuit: 'Tribal', emergentCapability: 'Sanctuary Hearth', emergentDescription: 'Forges loyal reciprocal bonds and restorative communal feasts.' },
  { id: '57-34', gateA: 57, gateB: 34, centerA: 'spleen', centerB: 'sacral', name: 'Power', circuit: 'Individual', emergentCapability: 'Archetypal Resilience', emergentDescription: 'Combines rapid intuitive reflexes with self-sustaining physical energy.' },
  { id: '50-27', gateA: 50, gateB: 27, centerA: 'spleen', centerB: 'sacral', name: 'Preservation', circuit: 'Tribal', emergentCapability: 'Stewardship Garden', emergentDescription: 'Nurtures ethical care and long-term vitality across the settlement.' },
  { id: '59-6', gateA: 59, gateB: 6, centerA: 'sacral', centerB: 'solar', name: 'Mating / Intimacy', circuit: 'Tribal', emergentCapability: 'Aura Bridge', emergentDescription: 'Dissolves interpersonal friction to birth creative partnerships.' },
  { id: '42-53', gateA: 42, gateB: 53, centerA: 'sacral', centerB: 'root', name: 'Maturation', circuit: 'Collective', emergentCapability: 'Full-Cycle Mastery', emergentDescription: 'Brings ambitious multi-stage projects cleanly from inception to harvest.' },
  { id: '3-60', gateA: 3, gateB: 60, centerA: 'sacral', centerB: 'root', name: 'Mutation', circuit: 'Individual', emergentCapability: 'Evolutionary Pulse', emergentDescription: 'Introduces enduring structural novelty out of patient limitation.' },
  { id: '9-52', gateA: 9, gateB: 52, centerA: 'sacral', centerB: 'root', name: 'Concentration', circuit: 'Collective', emergentCapability: 'Deep Focus Studio', emergentDescription: 'Sustains calm, unbroken attention until intricate problems resolve.' },
  { id: '32-54', gateA: 32, gateB: 54, centerA: 'spleen', centerB: 'root', name: 'Transformation', circuit: 'Tribal', emergentCapability: 'Collective Ascent', emergentDescription: 'Aligns practical ambition with instinctive recognition of enduring value.' },
  { id: '28-38', gateA: 28, gateB: 38, centerA: 'spleen', centerB: 'root', name: 'Struggle', circuit: 'Individual', emergentCapability: 'Purposeful Catalyst', emergentDescription: 'Discovers deep meaning by confronting worthwhile resistance.' },
  { id: '18-58', gateA: 18, gateB: 58, centerA: 'spleen', centerB: 'root', name: 'Judgment', circuit: 'Collective', emergentCapability: 'Joyful Refinement', emergentDescription: 'Polishes living systems toward greater health, beauty, and vitality.' },
  { id: '19-49', gateA: 19, gateB: 49, centerA: 'root', centerB: 'solar', name: 'Synthesis', circuit: 'Tribal', emergentCapability: 'Principled Sanctuary', emergentDescription: 'Harmonizes sensitive belonging with principled communal agreements.' },
  { id: '39-55', gateA: 39, gateB: 55, centerA: 'root', centerB: 'solar', name: 'Emoting', circuit: 'Individual', emergentCapability: 'Spirit Resonance', emergentDescription: 'Provokes creative emotional breakthroughs and artistic richness.' },
  { id: '41-30', gateA: 41, gateB: 30, centerA: 'root', centerB: 'solar', name: 'Recognition', circuit: 'Collective', emergentCapability: 'Possibility Catalyst', emergentDescription: 'Sparks vivid imagination that seeds new experiential timelines.' },
];

export const GATE_NAMES: Record<number, string> = {
  1: 'Self-Expression', 2: 'Direction of the Self', 3: 'Ordering', 4: 'Formulization',
  5: 'Fixed Rhythms', 6: 'Friction', 7: 'Role of the Self', 8: 'Contribution',
  9: 'Focus', 10: 'Behavior of the Self', 11: 'Ideas', 12: 'Caution',
  13: 'The Listener', 14: 'Power Skills', 15: 'Extremes', 16: 'Skills',
  17: 'Opinions', 18: 'Correction', 19: 'Wanting', 20: 'The Now',
  21: 'Hunter/Huntress', 22: 'Openness', 23: 'Assimilation', 24: 'Rationalizing',
  25: 'Spirit of the Self', 26: 'The Egoist', 27: 'Caring', 28: 'The Game Player',
  29: 'Perseverance', 30: 'Recognition of Feelings', 31: 'Leading', 32: 'Continuity',
  33: 'Privacy', 34: 'Power', 35: 'Change', 36: 'Crisis',
  37: 'Friendship', 38: 'The Fighter', 39: 'Provocation', 40: 'Aloneness',
  41: 'Contraction', 42: 'Growth', 43: 'Insight', 44: 'Alertness',
  45: 'The Gatherer', 46: 'Determination of the Self', 47: 'Realizing', 48: 'Depth',
  49: 'Principles', 50: 'Values', 51: 'Shock', 52: 'Stillness',
  53: 'Beginnings', 54: 'Ambition', 55: 'Spirit', 56: 'Stimulation',
  57: 'Intuitive Clarity', 58: 'Vitality', 59: 'Sexuality', 60: 'Acceptance',
  61: 'Mystery', 62: 'Detail', 63: 'Doubt', 64: 'Confusion',
};

const MOD360 = (deg: number) => ((deg % 360) + 360) % 360;

// Julian Day calculation from UTC date/time
function toJulianDay(birth: BirthInput): number {
  const [y, m, d] = birth.date.split('-').map(Number);
  const [hh, mm] = birth.time.split(':').map(Number);
  const year = Number.isFinite(y) ? y : 1994;
  const month = Number.isFinite(m) ? m : 6;
  const day = Number.isFinite(d) ? d : 15;
  const hourUtc = (Number.isFinite(hh) ? hh : 12) + (Number.isFinite(mm) ? mm : 0) / 60 - (birth.utcOffset || 0);

  let Y = year;
  let M = month;
  if (M <= 2) {
    Y -= 1;
    M += 12;
  }
  const A = Math.floor(Y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (Y + 4716)) + Math.floor(30.6001 * (M + 1)) + day + hourUtc / 24 + B - 1524.5;
}

// Analytical planetary ecliptic longitudes (Tropical, J2000 epoch)
function computePlanetaryLongitudes(jd: number): {
  planets: Record<string, number>;
  meanNorthNode: number;
  trueNorthNode: number;
} {
  const d = jd - 2451545.0; // days since J2000.0
  const T = d / 36525.0;

  // Sun mean longitude & equation of center
  const Lsun = MOD360(280.46646 + 0.98564736 * d);
  const Msun = MOD360(357.52911 + 0.98560028 * d);
  const MsunRad = (Msun * Math.PI) / 180;
  const sunLon = MOD360(Lsun + 1.9146 * Math.sin(MsunRad) + 0.02 * Math.sin(2 * MsunRad));
  const earthLon = MOD360(sunLon + 180);

  // Moon
  const Lmoon = MOD360(218.3164477 + 13.17639648 * d);
  const Mmoon = MOD360(134.9633964 + 13.06499295 * d);
  const Dmoon = MOD360(297.8501921 + 12.19074912 * d);
  const moonLon = MOD360(
    Lmoon +
      6.289 * Math.sin((Mmoon * Math.PI) / 180) +
      1.274 * Math.sin(((2 * Dmoon - Mmoon) * Math.PI) / 180) +
      0.658 * Math.sin((2 * Dmoon * Math.PI) / 180)
  );

  // Mean North Node & True North Node (oscillating nutation correction)
  const meanNorthNode = MOD360(125.04452 - 0.05295376 * d);
  const trueNorthNode = MOD360(
    meanNorthNode -
      1.4979 * Math.sin((2 * (Lsun - meanNorthNode) * Math.PI) / 180) -
      0.15 * Math.sin(MsunRad)
  );

  // Inner & outer planets (heliocentric -> geocentric approximation)
  const mercury = MOD360(sunLon + 22.8 * Math.sin(((252.2509 + 4.09233445 * d - sunLon) * Math.PI) / 180));
  const venus = MOD360(sunLon + 45.2 * Math.sin(((181.9798 + 1.60213034 * d - sunLon) * Math.PI) / 180));
  const mars = MOD360(355.433 + 0.52403295 * d + 10.691 * Math.sin(((19.373 + 0.52402068 * d) * Math.PI) / 180));
  const jupiter = MOD360(34.3515 + 0.08309121 * d + 5.555 * Math.sin(((20.0202 + 0.08308529 * d) * Math.PI) / 180));
  const saturn = MOD360(50.0774 + 0.03345965 * d + 6.406 * Math.sin(((317.0207 + 0.03344414 * d) * Math.PI) / 180));
  const uranus = MOD360(314.055 + 0.01173129 * d + 5.3 * Math.sin(((141.0498 + 0.01172834 * d) * Math.PI) / 180));
  const neptune = MOD360(304.3487 + 0.00598103 * d + 1.0 * Math.sin(((256.225 + 0.00598103 * d) * Math.PI) / 180));
  const pluto = MOD360(238.9581 + 0.00396878 * d + 14.2 * Math.sin(((14.882 + 0.00396878 * d) * Math.PI) / 180) + 0.2 * T);

  return {
    planets: {
      Sun: sunLon,
      Earth: earthLon,
      'North Node': trueNorthNode,
      'South Node': MOD360(trueNorthNode + 180),
      Moon: moonLon,
      Mercury: mercury,
      Venus: venus,
      Mars: mars,
      Jupiter: jupiter,
      Saturn: saturn,
      Uranus: uranus,
      Neptune: neptune,
      Pluto: pluto,
    },
    meanNorthNode,
    trueNorthNode,
  };
}

export function longitudeToGateLine(longitude: number): { gate: number; line: number } {
  // Rave mandala begins at 302.0° (2° Aquarius) = Gate 41 Line 1
  const shifted = MOD360(longitude - 302.0);
  const gateIndex = Math.floor(shifted / 5.625) % 64;
  const withinGate = shifted - gateIndex * 5.625;
  const line = Math.min(6, Math.max(1, Math.floor(withinGate / (5.625 / 6)) + 1));
  return { gate: RAVE_WHEEL_GATES[gateIndex], line };
}

function buildSingleChart(
  system: ChartSystem,
  label: string,
  pillarFocus: 'Mind' | 'Body' | 'Ego' | 'Individuality',
  pPlanets: Record<string, number>,
  dPlanets: Record<string, number>,
  offsetP: number,
  offsetD: number
): SingleChartResult {
  const personalityGates: GateActivation[] = Object.entries(pPlanets).map(([planet, lon]) => {
    const adjusted = MOD360(lon - offsetP);
    const { gate, line } = longitudeToGateLine(adjusted);
    return { planet, gate, line, longitude: adjusted, isDesign: false };
  });

  const designGates: GateActivation[] = Object.entries(dPlanets).map(([planet, lon]) => {
    const adjusted = MOD360(lon - offsetD);
    const { gate, line } = longitudeToGateLine(adjusted);
    return { planet, gate, line, longitude: adjusted, isDesign: true };
  });

  const allGateSet = new Set<number>([
    ...personalityGates.map((g) => g.gate),
    ...designGates.map((g) => g.gate),
  ]);

  const activeChannels = CHANNELS.filter(
    (ch) => allGateSet.has(ch.gateA) && allGateSet.has(ch.gateB)
  );

  const definedSet = new Set<CenterId>();
  const adjacency = new Map<CenterId, Set<CenterId>>();
  for (const ch of activeChannels) {
    definedSet.add(ch.centerA);
    definedSet.add(ch.centerB);
    if (!adjacency.has(ch.centerA)) adjacency.set(ch.centerA, new Set());
    if (!adjacency.has(ch.centerB)) adjacency.set(ch.centerB, new Set());
    adjacency.get(ch.centerA)!.add(ch.centerB);
    adjacency.get(ch.centerB)!.add(ch.centerA);
  }

  const allCenters: CenterId[] = ['head', 'ajna', 'throat', 'g', 'heart', 'sacral', 'solar', 'spleen', 'root'];
  const definedCenters = allCenters.filter((c) => definedSet.has(c));
  const undefinedCenters = allCenters.filter((c) => !definedSet.has(c));

  // Connected components for Definition type
  let components = 0;
  const visited = new Set<CenterId>();
  for (const c of definedCenters) {
    if (!visited.has(c)) {
      components++;
      const queue: CenterId[] = [c];
      visited.add(c);
      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (const nxt of adjacency.get(cur) || []) {
          if (!visited.has(nxt)) {
            visited.add(nxt);
            queue.push(nxt);
          }
        }
      }
    }
  }

  const definition: DefinitionType =
    components === 0
      ? 'No Definition'
      : components === 1
      ? 'Single Definition'
      : components === 2
      ? 'Split Definition'
      : components === 3
      ? 'Triple Split'
      : 'Quadruple Split';

  // Helper: check if any motor connects to Throat
  const motors: CenterId[] = ['sacral', 'solar', 'heart', 'root'];
  const isMotorConnectedToThroat = (): boolean => {
    if (!definedSet.has('throat')) return false;
    const seen = new Set<CenterId>(['throat']);
    const q: CenterId[] = ['throat'];
    while (q.length > 0) {
      const cur = q.shift()!;
      if (motors.includes(cur)) return true;
      for (const nxt of adjacency.get(cur) || []) {
        if (!seen.has(nxt)) {
          seen.add(nxt);
          q.push(nxt);
        }
      }
    }
    return false;
  };

  const hasSacral = definedSet.has('sacral');
  const motorToThroat = isMotorConnectedToThroat();

  let auraType: AuraType;
  if (definedCenters.length === 0) {
    auraType = 'Reflector';
  } else if (hasSacral && motorToThroat) {
    auraType = 'Manifesting Generator';
  } else if (hasSacral) {
    auraType = 'Generator';
  } else if (motorToThroat) {
    auraType = 'Manifestor';
  } else {
    auraType = 'Projector';
  }

  const strategyMap: Record<AuraType, { strategy: string; signature: string; notSelf: string }> = {
    Manifestor: { strategy: 'Inform before initiating', signature: 'Peace', notSelf: 'Anger' },
    Generator: { strategy: 'Wait to respond', signature: 'Satisfaction', notSelf: 'Frustration' },
    'Manifesting Generator': { strategy: 'Wait to respond, then inform', signature: 'Satisfaction & Peace', notSelf: 'Frustration & Anger' },
    Projector: { strategy: 'Wait for recognition & invitation', signature: 'Success', notSelf: 'Bitterness' },
    Reflector: { strategy: 'Wait a full lunar cycle', signature: 'Surprise', notSelf: 'Disappointment' },
  };

  let authority: AuthorityType = 'Lunar';
  if (definedSet.has('solar')) authority = 'Emotional';
  else if (definedSet.has('sacral')) authority = 'Sacral';
  else if (definedSet.has('spleen')) authority = 'Splenic';
  else if (definedSet.has('heart')) authority = motorToThroat ? 'Ego Manifested' : 'Ego Projected';
  else if (definedSet.has('g') && definedSet.has('throat')) authority = 'Self-Projected';
  else if (definedCenters.length > 0) authority = 'Environmental';
  else authority = 'Lunar';

  const pSun = personalityGates.find((g) => g.planet === 'Sun')!;
  const pEarth = personalityGates.find((g) => g.planet === 'Earth')!;
  const dSun = designGates.find((g) => g.planet === 'Sun')!;
  const dEarth = designGates.find((g) => g.planet === 'Earth')!;

  const profile = `${pSun.line}/${dSun.line}`;
  const angle =
    pSun.line <= 4 && dSun.line >= 3 && !(pSun.line === 4 && dSun.line === 1)
      ? 'Right Angle'
      : pSun.line === 4 && dSun.line === 1
      ? 'Juxtaposition'
      : 'Left Angle';
  const incarnationCross = `${angle} Cross (${pSun.gate}/${pEarth.gate} | ${dSun.gate}/${dEarth.gate})`;

  return {
    system,
    label,
    pillarFocus,
    auraType,
    strategy: strategyMap[auraType].strategy,
    signature: strategyMap[auraType].signature,
    notSelf: strategyMap[auraType].notSelf,
    authority,
    profile,
    definition,
    definedCenters,
    undefinedCenters,
    activeChannels,
    personalityGates,
    designGates,
    allGateNumbers: Array.from(allGateSet).sort((a, b) => a - b),
    incarnationCross,
  };
}

function hashFingerprint(str: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const partA = (h1 >>> 0).toString(16).padStart(8, '0');
  const partB = (h2 >>> 0).toString(16).padStart(8, '0');
  return `did:hd:${partA.slice(0, 4)}-${partB.slice(0, 4)}-${partA.slice(4, 8)}`;
}

export function calculateCompleteHumanDesign(birth: BirthInput): CompleteHumanDesignProfile {
  const jdPersonality = toJulianDay(birth);
  // Design occurs ~88 degrees of solar arc (~88.6 days) before birth
  const jdDesign = jdPersonality - 88.6;

  const year = Number(birth.date.split('-')[0]) || 1994;
  const yearsSince2000 = year - 2000;
  const precession = yearsSince2000 * (50.29 / 3600);

  // Ayanamsas
  const trueSiderealAyanamsa = 23.85 + precession; // Spica / True constellation alignment
  const faganBradleyAyanamsa = 24.736 + precession; // Fagan-Bradley ayanamsa

  const pData = computePlanetaryLongitudes(jdPersonality);
  const dData = computePlanetaryLongitudes(jdDesign);

  const tropical = buildSingleChart(
    'tropical',
    'Tropical (Mind Reference)',
    'Mind',
    pData.planets,
    dData.planets,
    0,
    0
  );

  const trueSidereal = buildSingleChart(
    'trueSidereal',
    'True Sidereal (Ego Reference)',
    'Ego',
    pData.planets,
    dData.planets,
    trueSiderealAyanamsa,
    trueSiderealAyanamsa
  );

  const faganBradley = buildSingleChart(
    'faganBradley',
    'Sidereal Fagan-Bradley (Body Reference)',
    'Body',
    pData.planets,
    dData.planets,
    faganBradleyAyanamsa,
    faganBradleyAyanamsa
  );

  const draconicMean = buildSingleChart(
    'draconicMean',
    'Draconic Mean Node (Individuality)',
    'Individuality',
    pData.planets,
    dData.planets,
    pData.meanNorthNode,
    dData.meanNorthNode
  );

  const draconicTrue = buildSingleChart(
    'draconicTrue',
    'Draconic True Node (Soul Imprint)',
    'Individuality',
    pData.planets,
    dData.planets,
    pData.trueNorthNode,
    dData.trueNorthNode
  );

  const charts: Record<ChartSystem, SingleChartResult> = {
    tropical,
    trueSidereal,
    faganBradley,
    draconicMean,
    draconicTrue,
  };

  // Compute 4-pillar synthesis (Mind, Body, Ego, Individuality)
  const mindScore = Math.min(98, 52 + tropical.activeChannels.length * 10 + (tropical.definedCenters.includes('ajna') ? 12 : 0));
  const bodyScore = Math.min(98, 54 + faganBradley.activeChannels.length * 10 + (faganBradley.definedCenters.includes('sacral') || faganBradley.definedCenters.includes('spleen') ? 14 : 0));
  const egoScore = Math.min(98, 50 + trueSidereal.activeChannels.length * 11 + (trueSidereal.definedCenters.includes('heart') || trueSidereal.definedCenters.includes('throat') ? 14 : 0));
  const indivScore = Math.min(98, 56 + Math.max(draconicMean.activeChannels.length, draconicTrue.activeChannels.length) * 10 + (draconicTrue.definedCenters.includes('g') ? 14 : 0));

  const conditioningThemes = tropical.undefinedCenters.slice(0, 3).map(
    (c) => `${CENTER_META[c].name} Openness: ${CENTER_META[c].undefinedLesson}`
  );

  const roleModelDirectives = [
    `Lead with Tropical ${tropical.auraType} Strategy: ${tropical.strategy}.`,
    `Ground decisions via ${tropical.authority} Authority before committing energy.`,
    `Honor Sidereal Fagan-Bradley (${faganBradley.auraType} ${faganBradley.profile}) somatic pacing in the Body.`,
    `Express True Sidereal (${trueSidereal.auraType}) Ego integrity without over-proving.`,
    `Evolve Individuality through Draconic ${draconicTrue.profile} / ${draconicMean.profile} relational mirrors.`,
  ];

  const signatureSeed = `${tropical.allGateNumbers.join(',')}|${trueSidereal.allGateNumbers.join(',')}|${faganBradley.allGateNumbers.join(',')}|${draconicTrue.allGateNumbers.join(',')}`;

  const pillars: FourPillarSynthesis = {
    mind: {
      score: mindScore,
      lens: 'tropical',
      summary: `Tropical ${tropical.auraType} (${tropical.profile}) — ${tropical.strategy}.`,
      keyGates: tropical.personalityGates.slice(0, 4).map((g) => g.gate),
    },
    body: {
      score: bodyScore,
      lens: 'faganBradley',
      summary: `Fagan-Bradley ${faganBradley.auraType} (${faganBradley.profile}) — ${faganBradley.authority} bodily anchor.`,
      keyGates: faganBradley.designGates.slice(0, 4).map((g) => g.gate),
    },
    ego: {
      score: egoScore,
      lens: 'trueSidereal',
      summary: `True Sidereal ${trueSidereal.auraType} (${trueSidereal.profile}) — ${trueSidereal.definition}.`,
      keyGates: trueSidereal.personalityGates.slice(0, 4).map((g) => g.gate),
    },
    individuality: {
      score: indivScore,
      lens: 'draconicTrue',
      summary: `Draconic True ${draconicTrue.auraType} (${draconicTrue.profile}) · Mean ${draconicMean.auraType} (${draconicMean.profile}).`,
      keyGates: draconicTrue.allGateNumbers.slice(0, 4),
    },
    decentralizedFingerprint: hashFingerprint(signatureSeed),
    conditioningThemes,
    roleModelDirectives,
  };

  return { birth, charts, pillars };
}
