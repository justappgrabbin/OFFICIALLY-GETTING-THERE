import fs from 'node:fs';
import path from 'node:path';
import { astrology, normalize } from './original/AstroEngine.js';
import { humanDesign, CHANNELS, GATE_KEYWORDS, LINE_ARCHETYPES } from './original/HumanDesignEngine.js';
import { consciousness } from './original/ConsciousnessEngine.js';
import { RUNTIME_ROOT, atomicWriteFile, resolveConfinedPath } from '../symbolic/storage.ts';
import {
  KING_WEN_HEXAGRAM_NAMES,
  PLANETARY_BODIES,
  addressForArcSecDMS,
  gateBits,
} from '../symbolic/generativeAddress.ts';
import { computeWheelProvenance, type WheelProvenanceCode } from '../symbolic/dimensional.ts';

/**
 * Direct runtime bridge preserving and executing the original
 * Resonance-Network engines (AstroEngine.js, HumanDesignEngine.js,
 * ConsciousnessEngine.js, LabEngine.js, ProfileStore.js) inside AutoMind.
 */

export interface BirthConfiguration {
  id?: string;
  userId: string;
  name: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  birthplace: string;
  timezone: string; // IANA e.g. America/Los_Angeles
  timezoneOffset: number; // hours offset from UTC, e.g. -8
  lat: number;
  lon: number;
  updatedAt?: string;
}

export interface PlanetaryActivationRecord {
  planet: string;
  side: 'Personality' | 'Design';
  longitude: number;
  zodiacSign: string;
  signDegree: number; // 0..29
  minute: number; // 0..59
  second: number; // 0..59
  arcSubdivision: number; // 0..99
  house12: number; // 1..12
  house8: number; // 1..8
  gate: number; // 1..64
  keyword: string;
  hexagramName: string;
  fuxiBits: number[];
  line: number; // 1..6
  lineArchetype: string;
  color: number; // 1..6
  tone: number; // 1..6
  base: number; // strictly 1..5
  center: string;
}

export interface CalculatedPersonalProfile {
  id: string;
  userId: string;
  name: string;
  birthData: BirthConfiguration;
  savedAt: string;
  astrology: {
    tropical: any;
    sidereal: any;
    draconic: any;
  };
  humanDesign: {
    type: string;
    strategy: string;
    authority: string;
    profile: string;
    profileDetail: {
      conscious: number;
      unconscious: number;
      consciousArchetype: string;
      unconsciousArchetype: string;
    };
    definition: { count: number; type: string };
    centers: Record<string, { name: string; defined: boolean; channels: string[] }>;
    channels: Array<{ a: number; b: number; centerA: string; centerB: string }>;
    activeGates: number[];
    gateProvenance: Record<number, WheelProvenanceCode>;
    personality: PlanetaryActivationRecord[];
    design: PlanetaryActivationRecord[];
    designDate: string;
    incarnationCross: {
      personalitySun: number;
      personalityEarth: number;
      designSun: number;
      designEarth: number;
      label: string;
    };
    calculation: {
      gateWheelStart: string;
      designRule: string;
      precision: string;
    };
  };
  fields: Record<
    string,
    {
      field: string;
      method: string;
      sourcePlanet: string;
      primary: {
        gate: number;
        keyword: string;
        line: number;
        lineArchetype: string;
        color: number;
        tone: number;
        base: number;
        longitude: number;
      };
      earth: {
        gate: number;
        keyword: string;
        line: number;
        color: number;
        tone: number;
        base: number;
        longitude: number;
      };
      waveform: number[];
      resonanceFreq: number;
      energy: number;
    }
  >;
  coherence: number;
  dominant: {
    field: string;
    method: string;
    sourcePlanet: string;
    energy: number;
    primary: { gate: number; line: number; keyword: string };
  } | null;
}

export interface LabExperimentDefinition {
  id: string;
  field: string;
  gate: number;
  planet: string;
  title: string;
  hypothesis: string;
  metric: string;
  epistemicStatus: 'research-hypothesis';
}

export const LAB_EXPERIMENTS: readonly LabExperimentDefinition[] = [
  {
    id: 'gate46-joy',
    field: 'Heart',
    gate: 46,
    planet: 'Venus',
    title: 'Gate 46 Joy Enhancement',
    hypothesis: 'When Gate 46 is active with a Venus transit, joy/trust observations may rise within the following 72 hours.',
    metric: 'joy',
    epistemicStatus: 'research-hypothesis',
  },
  {
    id: 'gate43-clarity',
    field: 'Mind',
    gate: 43,
    planet: 'Jupiter',
    title: 'Gate 43 Mind Clarity',
    hypothesis: 'When Gate 43 is active with a Jupiter transit, journal clarity may differ from non-transit periods.',
    metric: 'clarity',
    epistemicStatus: 'research-hypothesis',
  },
  {
    id: 'gate29-perseverance',
    field: 'Body',
    gate: 29,
    planet: 'Mars',
    title: 'Gate 29 Body Perseverance',
    hypothesis: 'When Gate 29 is active with a Mars transit, fatigue or overcommitment may change.',
    metric: 'energy',
    epistemicStatus: 'research-hypothesis',
  },
  {
    id: 'gate1-manifestation',
    field: 'Will',
    gate: 1,
    planet: 'Jupiter',
    title: 'Gate 1 Will Manifestation',
    hypothesis: 'When Gate 1 is active with a Jupiter transit, completion and creative output may change.',
    metric: 'completion',
    epistemicStatus: 'research-hypothesis',
  },
  {
    id: 'gate15-synchronicity',
    field: 'Soul',
    gate: 15,
    planet: 'Pluto',
    title: 'Gate 15 Soul Synchronicity',
    hypothesis: 'When Gate 15 is active with a Pluto transit, symbolic or synchronistic observations may change.',
    metric: 'synchronicity',
    epistemicStatus: 'research-hypothesis',
  },
  {
    id: 'gate36-crisis',
    field: 'Shadow',
    gate: 36,
    planet: 'Mars',
    title: 'Gate 36 Shadow Crisis',
    hypothesis: 'When Gate 36 is active with a Mars transit, mood volatility may change.',
    metric: 'volatility',
    epistemicStatus: 'research-hypothesis',
  },
] as const;

export const CENTER_GATES: Readonly<Record<string, readonly number[]>> = {
  Head: [64, 61, 63],
  Ajna: [47, 24, 4, 17, 43, 11],
  Throat: [62, 23, 56, 35, 12, 45, 33, 20, 8, 31, 16],
  G: [7, 1, 13, 10, 25, 15, 46, 2],
  Ego: [21, 40, 26, 51],
  Spleen: [48, 57, 44, 50, 32, 28, 18],
  Sacral: [5, 14, 29, 59, 9, 3, 42, 27, 34],
  'Solar Plexus': [36, 22, 37, 6, 49, 55, 30],
  Root: [58, 38, 54, 53, 60, 52, 19, 39, 41],
};

export function gateToCenter(gate: number): string {
  for (const [center, gates] of Object.entries(CENTER_GATES)) {
    if (gates.includes(gate)) return center;
  }
  return 'G';
}

export const RESONANCE_CALCULATION_AUDIT = [
  {
    id: 'astro-keplerian-ephemeris',
    module: 'Resonance-Network/Core/AstroEngine.js',
    status: 'experimental-local-approximation',
    summary: 'Local Keplerian orbital elements for Sun, Moon, Mercury–Pluto, North/South Node, Tropical/Sidereal (Lahiri)/Draconic triads, and Whole-Sign/Ascendant houses.',
    note: 'Authoritative Swiss Ephemeris precision is referenced in automind-resonance-network/chart.py; this local JS engine stays within ~0.5°–1.5° for inner bodies without external C bindings.',
  },
  {
    id: 'hd-36-channel-graph',
    module: 'Resonance-Network/Core/HumanDesignEngine.js',
    status: 'authoritative-recovered',
    summary: 'Exact 64-Gate mandala sequence, 36 established BodyGraph channels, 9 Centers, Type, Strategy, Authority, Profile, Definition components, Incarnation Cross, and 88° solar arc Design epoch solver.',
    note: 'Strict 5-base subdivision (baseWidth = toneWidth / 5) verified consistent across HumanDesignEngine.js and automind-resonance-network/human_design.py.',
  },
  {
    id: 'wheel-origin-convention',
    module: 'HumanDesignEngine.js vs automind-resonance-network/chart.py',
    status: 'disclosed-convention-delta',
    summary: 'Original HumanDesignEngine.js anchors Gate 41 at 302° tropical longitude (~2° Aquarius), whereas automind-resonance-network/chart.py uses 300°.',
    note: 'AutoMind preserves the original Resonance-Network 302° anchor in active calculations and records the convention explicitly on every chart.',
  },
  {
    id: 'consciousness-9-fields',
    module: 'Resonance-Network/Core/ConsciousnessEngine.js',
    status: 'research-model',
    summary: '9 Consciousness Fields (Mind, Heart, Body, Spirit, Shadow, Light, Void, Form, Flow), 64-point harmonic waveforms, coherence score, and positional electromagnetic channel comparison.',
    note: 'Preserved verbatim from Resonance-Network as an experimental research model rather than an established physical law.',
  },
  {
    id: 'lab-6-experiments',
    module: 'Resonance-Network/Core/LabEngine.js',
    status: 'research-protocol',
    summary: 'Six empirical self-observation protocols correlating natal gate activation and live planetary transits (Gates 46, 43, 29, 1, 15, 36).',
    note: 'Observations are logged with live transit evaluations and summarized statistically per profile.',
  },
] as const;

const SIGNS_12 = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
] as const;

function enrichActivation(raw: any, side: 'Personality' | 'Design'): PlanetaryActivationRecord {
  const lon = normalize(Number(raw.longitude || 0));
  const totalArcSec = lon * 3600;
  const dms = addressForArcSecDMS(Math.floor(totalArcSec));
  const fracSecond = totalArcSec - Math.floor(totalArcSec);
  const arcSubdivision = Math.min(99, Math.max(0, Math.floor(fracSecond * 100)));
  const signIndex = Math.floor(lon / 30) % 12;
  const signDegree = Math.floor(lon % 30);
  const gate = Number(raw.gate);
  const base = Math.min(5, Math.max(1, Number(raw.base || 1)));
  return {
    planet: String(raw.planet),
    side,
    longitude: Number(lon.toFixed(4)),
    zodiacSign: SIGNS_12[signIndex],
    signDegree,
    minute: dms.minute,
    second: dms.second,
    arcSubdivision,
    house12: signIndex + 1,
    house8: Math.floor(lon / 45) % 8 + 1,
    gate,
    keyword: (GATE_KEYWORDS as Record<number, string>)[gate] ?? `Gate ${gate}`,
    hexagramName: KING_WEN_HEXAGRAM_NAMES[gate - 1] ?? `Hexagram ${gate}`,
    fuxiBits: gateBits(gate),
    line: Number(raw.line),
    lineArchetype: (LINE_ARCHETYPES as Record<number, string>)[Number(raw.line)] ?? `Line ${raw.line}`,
    color: Number(raw.color),
    tone: Number(raw.tone),
    base,
    center: gateToCenter(gate),
  };
}

export async function calculateFullResonanceProfile(
  birth: BirthConfiguration
): Promise<CalculatedPersonalProfile> {
  const normalizedBirth: BirthConfiguration = {
    id: birth.id || `profile-${birth.userId}`,
    userId: birth.userId,
    name: birth.name?.trim() || 'Personal Profile',
    date: birth.date,
    time: birth.time,
    birthplace: birth.birthplace?.trim() || 'Unspecified',
    timezone: birth.timezone || 'UTC',
    timezoneOffset: Number.isFinite(Number(birth.timezoneOffset)) ? Number(birth.timezoneOffset) : 0,
    lat: Number.isFinite(Number(birth.lat)) ? Number(birth.lat) : 0,
    lon: Number.isFinite(Number(birth.lon)) ? Number(birth.lon) : 0,
    updatedAt: new Date().toISOString(),
  };

  const rawProfile = await consciousness.calculateProfile(normalizedBirth);
  const personality = (rawProfile.humanDesign.personality as any[]).map((a) =>
    enrichActivation(a, 'Personality')
  );
  const design = (rawProfile.humanDesign.design as any[]).map((a) =>
    enrichActivation(a, 'Design')
  );

  const dSet = new Set(design.map((a) => a.gate));
  const pSet = new Set(personality.map((a) => a.gate));
  const gateProvenance: Record<number, WheelProvenanceCode> = {};
  for (let g = 1; g <= 64; g++) {
    const prov = computeWheelProvenance(dSet.has(g), pSet.has(g));
    if (prov.code !== 0) {
      gateProvenance[g] = prov.code;
    }
  }

  return {
    id: normalizedBirth.id!,
    userId: normalizedBirth.userId,
    name: normalizedBirth.name,
    birthData: normalizedBirth,
    savedAt: new Date().toISOString(),
    astrology: rawProfile.astrology,
    humanDesign: {
      ...rawProfile.humanDesign,
      gateProvenance,
      personality,
      design,
    },
    fields: rawProfile.fields,
    coherence: Number(rawProfile.coherence.toFixed(4)),
    dominant: rawProfile.dominant
      ? {
          field: rawProfile.dominant.field,
          method: rawProfile.dominant.method,
          sourcePlanet: rawProfile.dominant.sourcePlanet,
          energy: Number(rawProfile.dominant.energy.toFixed(4)),
          primary: {
            gate: rawProfile.dominant.primary.gate,
            line: rawProfile.dominant.primary.line,
            keyword: rawProfile.dominant.primary.keyword,
          },
        }
      : null,
  };
}

export function comparePersonalProfiles(
  profileA: CalculatedPersonalProfile,
  profileB: CalculatedPersonalProfile
) {
  const result = consciousness.calculateResonance(profileA, profileB);
  const gatesA = new Set(profileA.humanDesign.activeGates);
  const gatesB = new Set(profileB.humanDesign.activeGates);
  const electromagneticDetails = CHANNELS.filter(
    (ch: any) =>
      (gatesA.has(ch.a) && !gatesA.has(ch.b) && gatesB.has(ch.b) && !gatesB.has(ch.a)) ||
      (gatesA.has(ch.b) && !gatesA.has(ch.a) && gatesB.has(ch.a) && !gatesB.has(ch.b))
  ).map((ch: any) => ({
    channel: `${ch.a}-${ch.b}`,
    centers: `${ch.centerA} ↔ ${ch.centerB}`,
    gateA: gatesA.has(ch.a) ? ch.a : ch.b,
    gateB: gatesA.has(ch.a) ? ch.b : ch.a,
  }));

  return {
    ...result,
    electromagneticDetails,
    provenanceNote: 'Calculated via original Resonance-Network/Core/ConsciousnessEngine.js + HumanDesignEngine.js 36-channel graph.',
  };
}

export interface LabObservationRecord {
  id: string;
  userId: string;
  createdAt: string;
  experimentId: string;
  profileId: string | null;
  profileName: string;
  gate: number;
  transitPlanet: string;
  metrics: Record<string, number>;
  notes: string;
  evaluation: {
    natalActive: boolean;
    transitGateMatch: boolean;
    transit: any;
    fieldEnergy: number | null;
    status: 'active-window' | 'natal-gate-active' | 'transit-window' | 'baseline';
  };
  transitAt: string;
}

export interface NotebookEntryRecord {
  id: string;
  userId: string;
  title: string;
  section: 'Field Notes' | 'Consciousness Lab' | 'Positional Diagrams' | 'Address Grammar' | 'Indiverse Sketches';
  body: string;
  linkedGate?: number | null;
  linkedGasKey?: string | null;
  linkedExperimentId?: string | null;
  diagramKind?: 'waveform' | 'bodygraph-mini' | 'phase-orbit' | 'none';
  createdAt: string;
  updatedAt: string;
}

export interface ResonanceMeshPost {
  id: string;
  authorUserId: string;
  authorName: string;
  authorHdType: string;
  authorProfile: string;
  authorSunGate: number;
  authorSunLine: number;
  channelTopic: string;
  title: string;
  body: string;
  linkedGate: number | null;
  linkedGasKey: string | null;
  resonanceAcknowledgements: string[];
  replies: Array<{
    id: string;
    authorUserId: string;
    authorName: string;
    authorSunGate: number | null;
    body: string;
    createdAt: string;
  }>;
  createdAt: string;
}

const RN_DIR = path.resolve(RUNTIME_ROOT, 'resonance-network');
const PROFILES_FILE = resolveConfinedPath(RN_DIR, 'profiles.json');
const LAB_OBS_FILE = resolveConfinedPath(RN_DIR, 'lab-observations.json');
const NOTEBOOK_FILE = resolveConfinedPath(RN_DIR, 'notebook-entries.json');
const MESH_POSTS_FILE = resolveConfinedPath(RN_DIR, 'mesh-posts.json');

export class ResonanceNetworkStore {
  private profiles: Map<string, CalculatedPersonalProfile> = new Map();
  private observations: LabObservationRecord[] = [];
  private notebookEntries: NotebookEntryRecord[] = [];
  private meshPosts: ResonanceMeshPost[] = [];

  constructor() {
    if (!fs.existsSync(RN_DIR)) {
      fs.mkdirSync(RN_DIR, { recursive: true });
    }
    this.loadAll();
  }

  private loadAll(): void {
    if (fs.existsSync(PROFILES_FILE)) {
      try {
        const list = JSON.parse(fs.readFileSync(PROFILES_FILE, 'utf8')) as CalculatedPersonalProfile[];
        for (const p of list) {
          if (p?.userId) this.profiles.set(p.userId, p);
        }
      } catch {
        // start clean
      }
    }
    if (fs.existsSync(LAB_OBS_FILE)) {
      try {
        this.observations = JSON.parse(fs.readFileSync(LAB_OBS_FILE, 'utf8')) as LabObservationRecord[];
      } catch {
        this.observations = [];
      }
    }
    if (fs.existsSync(NOTEBOOK_FILE)) {
      try {
        this.notebookEntries = JSON.parse(fs.readFileSync(NOTEBOOK_FILE, 'utf8')) as NotebookEntryRecord[];
      } catch {
        this.notebookEntries = [];
      }
    }
    if (fs.existsSync(MESH_POSTS_FILE)) {
      try {
        this.meshPosts = JSON.parse(fs.readFileSync(MESH_POSTS_FILE, 'utf8')) as ResonanceMeshPost[];
      } catch {
        this.meshPosts = [];
      }
    }
  }

  private persistProfiles(): void {
    atomicWriteFile(PROFILES_FILE, JSON.stringify(Array.from(this.profiles.values()), null, 2));
  }

  private persistObservations(): void {
    atomicWriteFile(LAB_OBS_FILE, JSON.stringify(this.observations, null, 2));
  }

  private persistNotebook(): void {
    atomicWriteFile(NOTEBOOK_FILE, JSON.stringify(this.notebookEntries, null, 2));
  }

  private persistMeshPosts(): void {
    atomicWriteFile(MESH_POSTS_FILE, JSON.stringify(this.meshPosts, null, 2));
  }

  getProfile(userId: string): CalculatedPersonalProfile | null {
    return this.profiles.get(userId) ?? null;
  }

  listProfiles(): CalculatedPersonalProfile[] {
    return Array.from(this.profiles.values());
  }

  async saveBirthProfile(birth: BirthConfiguration): Promise<CalculatedPersonalProfile> {
    const calculated = await calculateFullResonanceProfile(birth);
    this.profiles.set(birth.userId, calculated);
    this.persistProfiles();
    return calculated;
  }

  deleteProfile(userId: string): boolean {
    const existed = this.profiles.delete(userId);
    if (existed) this.persistProfiles();
    return existed;
  }

  getLiveTransitState(profile: CalculatedPersonalProfile | null, at: Date = new Date()) {
    const lat = Number(profile?.birthData?.lat ?? 0);
    const lon = Number(profile?.birthData?.lon ?? 0);
    const triad = astrology.calculateForDate(at, lat, lon);
    const activations: PlanetaryActivationRecord[] = [];
    for (const body of PLANETARY_BODIES) {
      let bodyLon = 0;
      if (body === 'Earth') {
        const sun = triad.tropical.positions.find((p: any) => p.planet === 'Sun');
        bodyLon = normalize((sun?.longitude ?? 0) + 180);
      } else if (body === 'North Node') {
        bodyLon = triad.tropical.northNode.longitude;
      } else if (body === 'South Node') {
        bodyLon = triad.tropical.southNode.longitude;
      } else {
        bodyLon = triad.tropical.positions.find((p: any) => p.planet === body)?.longitude ?? 0;
      }
      const rawAct = humanDesign.longitudeToActivation(bodyLon);
      activations.push(enrichActivation({ planet: body, ...rawAct }, 'Personality'));
    }

    const gatesByPlanet: Record<string, PlanetaryActivationRecord> = {};
    for (const act of activations) {
      gatesByPlanet[act.planet] = act;
    }

    return {
      at: at.toISOString(),
      triad,
      activations,
      gatesByPlanet,
    };
  }

  evaluateLabExperiment(
    experimentId: string,
    profile: CalculatedPersonalProfile | null,
    at: Date = new Date()
  ) {
    const experiment = LAB_EXPERIMENTS.find((e) => e.id === experimentId);
    if (!experiment) throw new Error(`Unknown lab experiment: ${experimentId}`);
    const transit = this.getLiveTransitState(profile, at);
    const natalActive = Boolean(profile?.humanDesign?.activeGates?.includes(experiment.gate));
    const transitAct = transit.gatesByPlanet[experiment.planet] ?? null;
    const transitGateMatch = transitAct?.gate === experiment.gate;
    const field = profile?.fields?.[experiment.field] ?? null;
    const status: LabObservationRecord['evaluation']['status'] =
      natalActive && transitGateMatch
        ? 'active-window'
        : natalActive
        ? 'natal-gate-active'
        : transitGateMatch
        ? 'transit-window'
        : 'baseline';

    return {
      experiment,
      natalActive,
      transitGateMatch,
      transit: transitAct,
      fieldEnergy: field?.energy ?? null,
      status,
      transitAt: transit.at,
    };
  }

  logLabObservation(params: {
    userId: string;
    experimentId: string;
    metrics: Record<string, number>;
    notes: string;
  }): LabObservationRecord {
    const profile = this.getProfile(params.userId);
    const evalRes = this.evaluateLabExperiment(params.experimentId, profile, new Date());
    const record: LabObservationRecord = {
      id: `obs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: params.userId,
      createdAt: new Date().toISOString(),
      experimentId: evalRes.experiment.id,
      profileId: profile?.id ?? null,
      profileName: profile?.name ?? 'Unregistered Profile',
      gate: evalRes.experiment.gate,
      transitPlanet: evalRes.experiment.planet,
      metrics: params.metrics,
      notes: params.notes,
      evaluation: {
        natalActive: evalRes.natalActive,
        transitGateMatch: evalRes.transitGateMatch,
        transit: evalRes.transit,
        fieldEnergy: evalRes.fieldEnergy,
        status: evalRes.status,
      },
      transitAt: evalRes.transitAt,
    };
    this.observations.unshift(record);
    this.persistObservations();
    return record;
  }

  listLabObservations(userId: string, experimentId?: string) {
    const filtered = this.observations.filter(
      (o) => o.userId === userId && (!experimentId || o.experimentId === experimentId)
    );
    const sums: Record<string, number> = {};
    const counts: Record<string, number> = {};
    for (const log of filtered) {
      for (const [k, v] of Object.entries(log.metrics || {})) {
        if (Number.isFinite(Number(v))) {
          sums[k] = (sums[k] || 0) + Number(v);
          counts[k] = (counts[k] || 0) + 1;
        }
      }
    }
    const averages: Record<string, number> = {};
    for (const k of Object.keys(sums)) {
      averages[k] = Number((sums[k] / counts[k]).toFixed(2));
    }
    return { observations: filtered, summary: { count: filtered.length, averages } };
  }

  listNotebookEntries(userId: string): NotebookEntryRecord[] {
    const userEntries = this.notebookEntries.filter((e) => e.userId === userId);
    if (userEntries.length > 0) return userEntries;
    // Provide one initial workspace template page if user has no entries yet
    const now = new Date().toISOString();
    const starter: NotebookEntryRecord = {
      id: `note-welcome-${userId.slice(0, 8)}`,
      userId,
      title: 'Research Log & Positional Baseline',
      section: 'Field Notes',
      body:
        'Welcome to your AutoMind Laboratory Notebook.\n\n' +
        'Every entry saved here persists to your personal profile and shares state directly with the OS Desktop and BodyGraph interfaces.\n\n' +
        '• Register your birth date, exact birth time, and birthplace in Settings to anchor your natal BodyGraph and 9 Consciousness Fields.\n' +
        '• Switch to the Consciousness Lab tab to run the six Resonance Network observation experiments against live planetary transits.\n' +
        '• Use Positional Diagrams and Address Grammar tabs to attach strict 5-base coordinates (Gate · Line · Color · Tone · Base 1–5) directly to your notes.',
      linkedGate: null,
      linkedGasKey: null,
      linkedExperimentId: null,
      diagramKind: 'waveform',
      createdAt: now,
      updatedAt: now,
    };
    this.notebookEntries.unshift(starter);
    this.persistNotebook();
    return [starter];
  }

  saveNotebookEntry(entry: Omit<NotebookEntryRecord, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): NotebookEntryRecord {
    const now = new Date().toISOString();
    if (entry.id) {
      const idx = this.notebookEntries.findIndex((e) => e.id === entry.id && e.userId === entry.userId);
      if (idx >= 0) {
        const updated: NotebookEntryRecord = {
          ...this.notebookEntries[idx],
          ...entry,
          updatedAt: now,
        };
        this.notebookEntries[idx] = updated;
        this.persistNotebook();
        return updated;
      }
    }
    const created: NotebookEntryRecord = {
      id: entry.id || `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: entry.userId,
      title: entry.title.trim() || 'Untitled Lab Page',
      section: entry.section,
      body: entry.body,
      linkedGate: entry.linkedGate ?? null,
      linkedGasKey: entry.linkedGasKey ?? null,
      linkedExperimentId: entry.linkedExperimentId ?? null,
      diagramKind: entry.diagramKind ?? 'none',
      createdAt: now,
      updatedAt: now,
    };
    this.notebookEntries.unshift(created);
    this.persistNotebook();
    return created;
  }

  deleteNotebookEntry(userId: string, entryId: string): boolean {
    const before = this.notebookEntries.length;
    this.notebookEntries = this.notebookEntries.filter((e) => !(e.id === entryId && e.userId === userId));
    if (this.notebookEntries.length !== before) {
      this.persistNotebook();
      return true;
    }
    return false;
  }

  listMeshPosts(): ResonanceMeshPost[] {
    return this.meshPosts;
  }

  createMeshPost(params: {
    userId: string;
    title: string;
    body: string;
    channelTopic: string;
    linkedGate?: number | null;
    linkedGasKey?: string | null;
  }): ResonanceMeshPost {
    const profile = this.getProfile(params.userId);
    const pSun = profile?.humanDesign.personality.find((a) => a.planet === 'Sun');
    const post: ResonanceMeshPost = {
      id: `rn-post-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      authorUserId: params.userId,
      authorName: profile?.name ?? 'Registered Member',
      authorHdType: profile?.humanDesign.type ?? 'Chart Unregistered',
      authorProfile: profile?.humanDesign.profile ?? '—',
      authorSunGate: pSun?.gate ?? 0,
      authorSunLine: pSun?.line ?? 0,
      channelTopic: params.channelTopic.trim() || 'Positional Research',
      title: params.title.trim(),
      body: params.body.trim(),
      linkedGate: params.linkedGate ?? (pSun?.gate ?? null),
      linkedGasKey: params.linkedGasKey ?? null,
      resonanceAcknowledgements: [],
      replies: [],
      createdAt: new Date().toISOString(),
    };
    this.meshPosts.unshift(post);
    this.persistMeshPosts();
    return post;
  }

  acknowledgeMeshPost(postId: string, userId: string): ResonanceMeshPost | null {
    const post = this.meshPosts.find((p) => p.id === postId);
    if (!post) return null;
    if (!post.resonanceAcknowledgements.includes(userId)) {
      post.resonanceAcknowledgements.push(userId);
      this.persistMeshPosts();
    }
    return post;
  }

  replyMeshPost(postId: string, userId: string, body: string): ResonanceMeshPost | null {
    const post = this.meshPosts.find((p) => p.id === postId);
    if (!post) return null;
    const profile = this.getProfile(userId);
    const pSun = profile?.humanDesign.personality.find((a) => a.planet === 'Sun');
    post.replies.push({
      id: `rn-reply-${Date.now()}`,
      authorUserId: userId,
      authorName: profile?.name ?? 'Member',
      authorSunGate: pSun?.gate ?? null,
      body: body.trim(),
      createdAt: new Date().toISOString(),
    });
    this.persistMeshPosts();
    return post;
  }
}
