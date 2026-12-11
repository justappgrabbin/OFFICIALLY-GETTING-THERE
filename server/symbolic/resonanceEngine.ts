import { astrology, normalize } from '../resonance-network/original/AstroEngine.js';
import { humanDesign, CHANNELS, GATE_KEYWORDS } from '../resonance-network/original/HumanDesignEngine.js';
import type { CalculatedPersonalProfile } from '../resonance-network/nodeRuntimeBridge.ts';
import {
  KING_WEN_HEXAGRAM_NAMES,
  PLANETARY_BODIES,
  addressForArcSecDMS,
} from './generativeAddress.ts';
import { computeWheelProvenance, type WheelProvenanceCode } from './dimensional.ts';

export type ResonanceAvailabilityState =
  | 'available-now'
  | 'waiting-resonance'
  | 'missing-configuration'
  | 'unresolved-eligibility';

export type ResonanceRuleAuthority =
  | 'always-open-core-tool'
  | 'demonstration-positional-rule'
  | 'unresolved-research-rule';

export interface AppResonanceRule {
  kind: 'always-available' | 'transit-harmonic' | 'unresolved';
  ruleAuthority?: ResonanceRuleAuthority;
  transitPlanets?: Array<'Sun' | 'Earth' | 'Moon' | 'Mercury' | 'Venus' | 'Mars' | 'Jupiter'>;
  matchMode?: 'natal-gate-or-channel' | 'channel-completion-only';
  requiredSpecificGates?: number[];
  ruleSummary: string;
  unresolvedReason?: string;
}

export interface AutoMindAppSpec {
  id: string;
  name: string;
  shortName: string;
  subtitle: string;
  category: 'core' | 'network' | 'science' | 'native-runtime' | 'resonance-gated';
  iconKey:
    | 'resonance-network'
    | 'bodygraph'
    | 'notebook'
    | 'indiverse'
    | 'availability'
    | 'ingestor'
    | 'assembler'
    | 'terminal'
    | 'youniverse-browser'
    | 'drive-vault'
    | 'settings'
    | 'lunar-chamber'
    | 'solar-composer'
    | 'harmonic-studio'
    | 'phase-lock-lab';
  residentId: string;
  phaseSpaceId: string;
  resonanceRule: AppResonanceRule;
}

export const AUTOMIND_APP_REGISTRY: readonly AutoMindAppSpec[] = [
  {
    id: 'app-resonance-network',
    name: 'Resonance Network',
    shortName: 'Resonance',
    subtitle: 'Federated positional mesh, 9 consciousness fields, and profile matching',
    category: 'network',
    iconKey: 'resonance-network',
    residentId: 'res-resonance-mesh',
    phaseSpaceId: 'sst-resonance-net',
    resonanceRule: {
      kind: 'always-available',
      ruleSummary: 'Core federated network — always accessible once launched.',
    },
  },
  {
    id: 'app-bodygraph',
    name: 'BodyGraph',
    shortName: 'BodyGraph',
    subtitle: 'Interactive 9-center, 64-gate, 36-channel Human Design chart',
    category: 'core',
    iconKey: 'bodygraph',
    residentId: 'res-bodygraph',
    phaseSpaceId: 'sst-resonance-net',
    resonanceRule: {
      kind: 'always-available',
      ruleSummary: 'Personal chart instrument — always accessible.',
    },
  },
  {
    id: 'app-notebook',
    name: 'Science Notebook & Lab',
    shortName: 'Notebook',
    subtitle: 'Persistent research pages, diagrams, and 6 Consciousness Lab experiments',
    category: 'science',
    iconKey: 'notebook',
    residentId: 'res-notebook-core',
    phaseSpaceId: 'sst-notebook',
    resonanceRule: {
      kind: 'always-available',
      ruleSummary: 'Personal research notebook — always accessible.',
    },
  },
  {
    id: 'app-indiverse',
    name: 'Indiverse',
    shortName: 'Indiverse',
    subtitle: 'Nested Semantic SpaceTime & 5-base Generative Address workbench',
    category: 'core',
    iconKey: 'indiverse',
    residentId: 'res-indiverse',
    phaseSpaceId: 'sst-root',
    resonanceRule: {
      kind: 'always-available',
      ruleSummary: 'Primary Semantic SpaceTime navigator — always accessible.',
    },
  },
  {
    id: 'app-availability',
    name: 'Availability Timeline',
    shortName: 'Resonance Clock',
    subtitle: 'Live personalized resonance schedule, transit windows, and positional rules',
    category: 'core',
    iconKey: 'availability',
    residentId: 'res-availability',
    phaseSpaceId: 'sst-root',
    resonanceRule: {
      kind: 'always-available',
      ruleSummary: 'System schedule — always accessible so you can inspect app openings.',
    },
  },
  {
    id: 'app-ingestor',
    name: 'File Ingestor',
    shortName: 'Ingestor',
    subtitle: 'Ingest, analyze, and complete source codebases in the native runtime',
    category: 'native-runtime',
    iconKey: 'ingestor',
    residentId: 'res-ingestor',
    phaseSpaceId: 'sst-ingestor',
    resonanceRule: {
      kind: 'always-available',
      ruleSummary: 'Native runtime utility — always accessible.',
    },
  },
  {
    id: 'app-assembler',
    name: 'Auto Assembler',
    shortName: 'Assembler',
    subtitle: 'Deterministic symbolic synthesis, mounted executables, and hypergraph rules',
    category: 'native-runtime',
    iconKey: 'assembler',
    residentId: 'res-assembler',
    phaseSpaceId: 'sst-assembler',
    resonanceRule: {
      kind: 'always-available',
      ruleSummary: 'Native runtime assembler — always accessible.',
    },
  },
  {
    id: 'app-terminal',
    name: 'Linux Terminal',
    shortName: 'Terminal',
    subtitle: 'Confined POSIX shell, file manager, package manager, and AutoMind CLI',
    category: 'native-runtime',
    iconKey: 'terminal',
    residentId: 'res-terminal',
    phaseSpaceId: 'sst-os',
    resonanceRule: {
      kind: 'always-available',
      ruleSummary: 'Native Linux host shell — always accessible.',
    },
  },
  {
    id: 'app-youniverse-browser',
    name: 'YOU-N-I-VERSE Browser & Studio',
    shortName: 'Studio Browser',
    subtitle: 'Self-served local Studio portal, SSRF-guarded browser, and Personalized Constructor',
    category: 'native-runtime',
    iconKey: 'youniverse-browser',
    residentId: 'res-youniverse-browser',
    phaseSpaceId: 'sst-indiverse',
    resonanceRule: {
      kind: 'always-available',
      ruleSummary: 'Browser & Studio workbench — always accessible.',
    },
  },
  {
    id: 'app-drive-vault',
    name: 'Drive Vault',
    shortName: 'Drive Vault',
    subtitle: 'Browse, save, edit, and ingest Google Drive files with explicit permissions',
    category: 'core',
    iconKey: 'drive-vault',
    residentId: 'res-drive-vault',
    phaseSpaceId: 'sst-root',
    resonanceRule: {
      kind: 'always-available',
      ruleSummary: 'Connected cloud storage — available when signed in to Google Drive.',
    },
  },
  {
    id: 'app-lunar-chamber',
    name: 'Lunar Observation Chamber',
    shortName: 'Lunar Lab',
    subtitle: 'Opens when the transiting Moon occupies or completes one of your natal Gates',
    category: 'resonance-gated',
    iconKey: 'lunar-chamber',
    residentId: 'res-lunar-chamber',
    phaseSpaceId: 'sst-notebook',
    resonanceRule: {
      kind: 'transit-harmonic',
      ruleAuthority: 'demonstration-positional-rule',
      transitPlanets: ['Moon'],
      matchMode: 'natal-gate-or-channel',
      ruleSummary: 'Demonstration positional transit rule: requires live transiting Moon to occupy one of your registered natal Gates or complete one of the 36 Human Design channels with your chart.',
    },
  },
  {
    id: 'app-harmonic-studio',
    name: 'Harmonic Channel Studio',
    shortName: 'Harmonic Studio',
    subtitle: 'Opens when transiting Sun, Mercury, or Venus completes a channel with your natal chart',
    category: 'resonance-gated',
    iconKey: 'harmonic-studio',
    residentId: 'res-harmonic-studio',
    phaseSpaceId: 'sst-resonance-net',
    resonanceRule: {
      kind: 'transit-harmonic',
      ruleAuthority: 'demonstration-positional-rule',
      transitPlanets: ['Sun', 'Mercury', 'Venus'],
      matchMode: 'natal-gate-or-channel',
      ruleSummary: 'Demonstration positional transit rule: requires transiting Sun, Mercury, or Venus to share a natal Gate or complete a BodyGraph channel with your registered birth chart.',
    },
  },
  {
    id: 'app-solar-composer',
    name: 'Solar Arc Composer',
    shortName: 'Solar Composer',
    subtitle: 'Opens exclusively when the transiting Sun or Earth completes an electromagnetic channel with your chart',
    category: 'resonance-gated',
    iconKey: 'solar-composer',
    residentId: 'res-solar-composer',
    phaseSpaceId: 'sst-assembler',
    resonanceRule: {
      kind: 'transit-harmonic',
      ruleAuthority: 'demonstration-positional-rule',
      transitPlanets: ['Sun', 'Earth'],
      matchMode: 'channel-completion-only',
      ruleSummary: 'Demonstration positional transit rule: requires transiting Sun or Earth to form a direct electromagnetic channel completion with one of your registered natal Gates.',
    },
  },
  {
    id: 'app-phase-lock-lab',
    name: 'Phase-Lock Conservatory',
    shortName: 'Phase-Lock',
    subtitle: 'Multi-body planetary harmonic research module (eligibility rule unresolved)',
    category: 'resonance-gated',
    iconKey: 'phase-lock-lab',
    residentId: 'res-phase-lock-lab',
    phaseSpaceId: 'sst-notebook',
    resonanceRule: {
      kind: 'unresolved',
      ruleAuthority: 'unresolved-research-rule',
      ruleSummary: 'Unresolved positional eligibility rule.',
      unresolvedReason:
        'Multi-body phase-lock eligibility has not been established as a verified law yet. Opening times are intentionally omitted rather than invented.',
    },
  },
  {
    id: 'app-settings',
    name: 'Settings',
    shortName: 'Settings',
    subtitle: 'Interface selection, personal birth chart, Google account, privacy, and diagnostics',
    category: 'core',
    iconKey: 'settings',
    residentId: 'res-settings',
    phaseSpaceId: 'sst-root',
    resonanceRule: {
      kind: 'always-available',
      ruleSummary: 'System configuration — always accessible.',
    },
  },
] as const;

export interface PositionalRelationshipMatch {
  transitPlanet: string;
  transitGate: number;
  transitLine: number;
  transitKeyword: string;
  relationship: 'shared-natal-gate' | 'channel-completion';
  natalGate: number;
  channelLabel?: string;
  centers?: string;
}

export interface EvaluatedAppAvailability {
  appId: string;
  name: string;
  shortName: string;
  subtitle: string;
  category: AutoMindAppSpec['category'];
  iconKey: AutoMindAppSpec['iconKey'];
  residentId: string;
  phaseSpaceId: string;
  state: ResonanceAvailabilityState;
  ruleAuthority: ResonanceRuleAuthority;
  registeredPositionalRequirements: {
    transitPlanets: string[];
    matchMode: string;
  };
  statusLabel: string;
  launchPermitted: boolean;
  timeGateEnforced: boolean;
  availableUntil: string | null;
  nextOpeningAt: string | null;
  nextClosingAt: string | null;
  nextOpeningRelationship: PositionalRelationshipMatch | null;
  activeRelationships: PositionalRelationshipMatch[];
  ruleSummary: string;
  explanation: string;
  evaluatedAt: string;
  isDynamicApp?: boolean;
  installedAppId?: string;
  compositionId?: string;
  mountedEndpoint?: string;
  linkedGates?: number[];
  linkedCenters?: string[];
  gasCanonicalKey?: string | null;
  sourceOrigin?: 'built-in' | 'installed-lifecycle' | 'personalized-composition';
}

function getTransitPlanetGateAt(
  planet: 'Sun' | 'Earth' | 'Moon' | 'Mercury' | 'Venus' | 'Mars' | 'Jupiter',
  at: Date
): { gate: number; line: number; longitude: number } {
  const trop = astrology.calculateTropical(at, 0, 0);
  let lon = 0;
  if (planet === 'Earth') {
    const sun = trop.positions.find((p: any) => p.planet === 'Sun');
    lon = normalize((sun?.longitude ?? 0) + 180);
  } else {
    lon = trop.positions.find((p: any) => p.planet === planet)?.longitude ?? 0;
  }
  const act = humanDesign.longitudeToActivation(lon);
  return { gate: act.gate, line: act.line, longitude: act.longitude };
}

function findMatchingRelationships(
  natalGates: Set<number>,
  rule: AppResonanceRule,
  at: Date
): PositionalRelationshipMatch[] {
  const planets = rule.transitPlanets ?? [];
  const matches: PositionalRelationshipMatch[] = [];

  for (const planet of planets) {
    const transit = getTransitPlanetGateAt(planet, at);
    if (rule.matchMode === 'natal-gate-or-channel' && natalGates.has(transit.gate)) {
      matches.push({
        transitPlanet: planet,
        transitGate: transit.gate,
        transitLine: transit.line,
        transitKeyword: (GATE_KEYWORDS as Record<number, string>)[transit.gate] ?? `Gate ${transit.gate}`,
        relationship: 'shared-natal-gate',
        natalGate: transit.gate,
      });
    }
    for (const ch of CHANNELS as Array<{ a: number; b: number; centerA: string; centerB: string }>) {
      if (ch.a === transit.gate && natalGates.has(ch.b)) {
        matches.push({
          transitPlanet: planet,
          transitGate: transit.gate,
          transitLine: transit.line,
          transitKeyword: (GATE_KEYWORDS as Record<number, string>)[transit.gate] ?? `Gate ${transit.gate}`,
          relationship: 'channel-completion',
          natalGate: ch.b,
          channelLabel: `${ch.a}-${ch.b}`,
          centers: `${ch.centerA} ↔ ${ch.centerB}`,
        });
      } else if (ch.b === transit.gate && natalGates.has(ch.a)) {
        matches.push({
          transitPlanet: planet,
          transitGate: transit.gate,
          transitLine: transit.line,
          transitKeyword: (GATE_KEYWORDS as Record<number, string>)[transit.gate] ?? `Gate ${transit.gate}`,
          relationship: 'channel-completion',
          natalGate: ch.a,
          channelLabel: `${ch.a}-${ch.b}`,
          centers: `${ch.centerA} ↔ ${ch.centerB}`,
        });
      }
    }
  }

  // Deduplicate by planet+transitGate+natalGate+relationship
  const seen = new Set<string>();
  return matches.filter((m) => {
    const key = `${m.transitPlanet}:${m.transitGate}:${m.natalGate}:${m.relationship}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function bisectBoundary(
  natalGates: Set<number>,
  rule: AppResonanceRule,
  loMs: number,
  hiMs: number,
  targetInsideAtLo: boolean
): number {
  let lo = loMs;
  let hi = hiMs;
  for (let i = 0; i < 12; i++) {
    const mid = Math.floor((lo + hi) / 2);
    const inside = findMatchingRelationships(natalGates, rule, new Date(mid)).length > 0;
    if (inside === targetInsideAtLo) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return hi;
}

export function evaluateAppAvailability(params: {
  app: AutoMindAppSpec;
  profile: CalculatedPersonalProfile | null;
  timeGateEnforced: boolean;
  at?: Date;
}): EvaluatedAppAvailability {
  const now = params.at ?? new Date();
  const { app, profile, timeGateEnforced } = params;

  const ruleAuthority: ResonanceRuleAuthority =
    app.resonanceRule.ruleAuthority ??
    (app.resonanceRule.kind === 'always-available'
      ? 'always-open-core-tool'
      : app.resonanceRule.kind === 'unresolved'
      ? 'unresolved-research-rule'
      : 'demonstration-positional-rule');

  const registeredPositionalRequirements = {
    transitPlanets: app.resonanceRule.transitPlanets ?? [],
    matchMode: app.resonanceRule.matchMode ?? app.resonanceRule.kind,
  };

  if (app.resonanceRule.kind === 'always-available') {
    return {
      appId: app.id,
      name: app.name,
      shortName: app.shortName,
      subtitle: app.subtitle,
      category: app.category,
      iconKey: app.iconKey,
      residentId: app.residentId,
      phaseSpaceId: app.phaseSpaceId,
      state: 'available-now',
      ruleAuthority,
      registeredPositionalRequirements,
      statusLabel: 'Available now',
      launchPermitted: true,
      timeGateEnforced,
      availableUntil: null,
      nextOpeningAt: null,
      nextClosingAt: null,
      nextOpeningRelationship: null,
      activeRelationships: [],
      ruleSummary: app.resonanceRule.ruleSummary,
      explanation: app.resonanceRule.ruleSummary,
      evaluatedAt: now.toISOString(),
    };
  }

  if (app.resonanceRule.kind === 'unresolved') {
    return {
      appId: app.id,
      name: app.name,
      shortName: app.shortName,
      subtitle: app.subtitle,
      category: app.category,
      iconKey: app.iconKey,
      residentId: app.residentId,
      phaseSpaceId: app.phaseSpaceId,
      state: 'unresolved-eligibility',
      ruleAuthority,
      registeredPositionalRequirements,
      statusLabel: 'Unresolved eligibility',
      launchPermitted: false,
      timeGateEnforced,
      availableUntil: null,
      nextOpeningAt: null,
      nextClosingAt: null,
      nextOpeningRelationship: null,
      activeRelationships: [],
      ruleSummary: app.resonanceRule.ruleSummary,
      explanation:
        app.resonanceRule.unresolvedReason ??
        'Eligibility rule is not yet resolved; opening windows cannot be calculated.',
      evaluatedAt: now.toISOString(),
    };
  }

  if (!profile || !profile.humanDesign?.activeGates?.length) {
    return {
      appId: app.id,
      name: app.name,
      shortName: app.shortName,
      subtitle: app.subtitle,
      category: app.category,
      iconKey: app.iconKey,
      residentId: app.residentId,
      phaseSpaceId: app.phaseSpaceId,
      state: 'missing-configuration',
      ruleAuthority,
      registeredPositionalRequirements,
      statusLabel: 'Missing birth chart',
      launchPermitted: false,
      timeGateEnforced,
      availableUntil: null,
      nextOpeningAt: null,
      nextClosingAt: null,
      nextOpeningRelationship: null,
      activeRelationships: [],
      ruleSummary: app.resonanceRule.ruleSummary,
      explanation:
        'Register your birth date, exact birth time, and birthplace in Settings → Personal Profile to compute personalized resonance access.',
      evaluatedAt: now.toISOString(),
    };
  }

  const natalGates = new Set<number>(profile.humanDesign.activeGates);
  const currentMatches = findMatchingRelationships(natalGates, app.resonanceRule, now);
  const hasMoon = Boolean(app.resonanceRule.transitPlanets?.includes('Moon'));
  const stepMs = hasMoon ? 30 * 60 * 1000 : 3 * 60 * 60 * 1000;
  const maxScanMs = (hasMoon ? 10 : 35) * 24 * 60 * 60 * 1000;
  const nowMs = now.getTime();

  if (currentMatches.length > 0) {
    // Calculate exact closing timestamp
    let availableUntil: string | null = null;
    for (let offset = stepMs; offset <= maxScanMs; offset += stepMs) {
      const probe = nowMs + offset;
      const probeMatches = findMatchingRelationships(natalGates, app.resonanceRule, new Date(probe));
      if (probeMatches.length === 0) {
        const boundary = bisectBoundary(natalGates, app.resonanceRule, probe - stepMs, probe, true);
        availableUntil = new Date(boundary).toISOString();
        break;
      }
    }

    const lead = currentMatches[0];
    const relDesc =
      lead.relationship === 'channel-completion'
        ? `Transiting ${lead.transitPlanet} in Gate ${lead.transitGate}.${lead.transitLine} (${lead.transitKeyword}) completes Channel ${lead.channelLabel} (${lead.centers}) with your natal Gate ${lead.natalGate}.`
        : `Transiting ${lead.transitPlanet} in Gate ${lead.transitGate}.${lead.transitLine} (${lead.transitKeyword}) activates your registered natal Gate ${lead.natalGate}.`;

    return {
      appId: app.id,
      name: app.name,
      shortName: app.shortName,
      subtitle: app.subtitle,
      category: app.category,
      iconKey: app.iconKey,
      residentId: app.residentId,
      phaseSpaceId: app.phaseSpaceId,
      state: 'available-now',
      ruleAuthority,
      registeredPositionalRequirements,
      statusLabel: availableUntil ? 'Available now' : 'Available now',
      launchPermitted: true,
      timeGateEnforced,
      availableUntil,
      nextOpeningAt: null,
      nextClosingAt: availableUntil,
      nextOpeningRelationship: null,
      activeRelationships: currentMatches,
      ruleSummary: app.resonanceRule.ruleSummary,
      explanation: relDesc,
      evaluatedAt: now.toISOString(),
    };
  }

  // Currently waiting: scan forward to calculate real next qualifying opening and closing times
  let nextOpeningAt: string | null = null;
  let nextClosingAt: string | null = null;
  let nextOpeningRelationship: PositionalRelationshipMatch | null = null;

  for (let offset = stepMs; offset <= maxScanMs; offset += stepMs) {
    const probe = nowMs + offset;
    const probeMatches = findMatchingRelationships(natalGates, app.resonanceRule, new Date(probe));
    if (probeMatches.length > 0) {
      const openMs = bisectBoundary(natalGates, app.resonanceRule, probe - stepMs, probe, false);
      nextOpeningAt = new Date(openMs).toISOString();
      nextOpeningRelationship =
        findMatchingRelationships(natalGates, app.resonanceRule, new Date(openMs + 60_000))[0] ??
        probeMatches[0];

      for (let closeOff = stepMs; closeOff <= maxScanMs; closeOff += stepMs) {
        const closeProbe = openMs + closeOff;
        if (findMatchingRelationships(natalGates, app.resonanceRule, new Date(closeProbe)).length === 0) {
          const closeMs = bisectBoundary(
            natalGates,
            app.resonanceRule,
            closeProbe - stepMs,
            closeProbe,
            true
          );
          nextClosingAt = new Date(closeMs).toISOString();
          break;
        }
      }
      break;
    }
  }

  const nextExplanation = nextOpeningAt && nextOpeningRelationship
    ? `Waiting for next qualifying resonance. Next window opens when transiting ${nextOpeningRelationship.transitPlanet} enters Gate ${nextOpeningRelationship.transitGate} (${nextOpeningRelationship.transitKeyword}), ${
        nextOpeningRelationship.relationship === 'channel-completion'
          ? `completing Channel ${nextOpeningRelationship.channelLabel} with your natal Gate ${nextOpeningRelationship.natalGate}`
          : `activating your natal Gate ${nextOpeningRelationship.natalGate}`
      }.`
    : `Waiting for next qualifying resonance. No qualifying transit occurs within the ${hasMoon ? 10 : 35}-day ephemeris scan horizon.`;

  return {
    appId: app.id,
    name: app.name,
    shortName: app.shortName,
    subtitle: app.subtitle,
    category: app.category,
    iconKey: app.iconKey,
    residentId: app.residentId,
    phaseSpaceId: app.phaseSpaceId,
    state: 'waiting-resonance',
    ruleAuthority,
    registeredPositionalRequirements,
    statusLabel: 'Waiting for resonance',
    launchPermitted: !timeGateEnforced,
    timeGateEnforced,
    availableUntil: null,
    nextOpeningAt,
    nextClosingAt,
    nextOpeningRelationship,
    activeRelationships: [],
    ruleSummary: app.resonanceRule.ruleSummary,
    explanation: nextExplanation,
    evaluatedAt: now.toISOString(),
  };
}

export function evaluateAllAppsAvailability(params: {
  profile: CalculatedPersonalProfile | null;
  timeGateEnforced: boolean;
  at?: Date;
}): EvaluatedAppAvailability[] {
  const now = params.at ?? new Date();
  return AUTOMIND_APP_REGISTRY.map((app) =>
    evaluateAppAvailability({
      app,
      profile: params.profile,
      timeGateEnforced: params.timeGateEnforced,
      at: now,
    })
  );
}

/**
 * Preserved 5-base live transit chart snapshot for diagnostics & resonance queries.
 */
export interface ChartTransitSnapshot {
  timestamp: string;
  baseConvention: '5-base';
  personalityGates: Array<{
    body: string;
    gate: number;
    line: number;
    color: number;
    tone: number;
    base: number;
    zodiacSign: string;
    hexagramName: string;
  }>;
  designGates: Array<{
    body: string;
    gate: number;
    line: number;
    color: number;
    tone: number;
    base: number;
    zodiacSign: string;
    hexagramName: string;
  }>;
  gateProvenance: Record<number, WheelProvenanceCode>;
  activeChannels: Array<{ a: number; b: number; centerA: string; centerB: string }>;
  definedCenters: string[];
}

const SIGNS_12 = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
] as const;

export function longitudeToFullActivation(longitude: number) {
  const lon = normalize(longitude);
  const act = humanDesign.longitudeToActivation(lon);
  const arcSeconds = Math.floor(lon * 3600);
  const dms = addressForArcSecDMS(arcSeconds);
  const signIndex = Math.floor(lon / 30) % 12;
  return {
    longitude: Number(lon.toFixed(4)),
    mandalaGate: act.gate,
    dmsGate: dms.gate,
    hexagramName: KING_WEN_HEXAGRAM_NAMES[act.gate - 1],
    line: act.line,
    color: act.color,
    tone: act.tone,
    base: Math.min(5, Math.max(1, act.base)),
    zodiacIndex: signIndex + 1,
    zodiacSign: SIGNS_12[signIndex],
    house12: signIndex + 1,
    house8: (Math.floor(lon / 45) % 8) + 1,
  };
}

export function calculateResonanceChartAt(at: Date = new Date()): ChartTransitSnapshot {
  const birthData = {
    date: at.toISOString().slice(0, 10),
    time: at.toISOString().slice(11, 16),
    timezoneOffset: 0,
    lat: 0,
    lon: 0,
  };
  const triad = astrology.calculateTriad(birthData);
  const hd = (humanDesign as any).calculate(birthData, triad);

  const mapRows = (rows: any[]) =>
    rows.map((r) => {
      const signIdx = Math.floor(normalize(r.longitude) / 30) % 12;
      return {
        body: String(r.planet),
        gate: Number(r.gate),
        line: Number(r.line),
        color: Number(r.color),
        tone: Number(r.tone),
        base: Math.min(5, Math.max(1, Number(r.base))),
        zodiacSign: SIGNS_12[signIdx],
        hexagramName: KING_WEN_HEXAGRAM_NAMES[Number(r.gate) - 1] ?? `Gate ${r.gate}`,
      };
    });

  const personalityGates = mapRows(hd.personality);
  const designGates = mapRows(hd.design);
  const dSet = new Set(designGates.map((g) => g.gate));
  const pSet = new Set(personalityGates.map((g) => g.gate));
  const gateProvenance: Record<number, WheelProvenanceCode> = {};
  for (let gate = 1; gate <= 64; gate++) {
    const prov = computeWheelProvenance(dSet.has(gate), pSet.has(gate));
    if (prov.code !== 0) gateProvenance[gate] = prov.code;
  }

  return {
    timestamp: at.toISOString(),
    baseConvention: '5-base',
    personalityGates,
    designGates,
    gateProvenance,
    activeChannels: (hd.channels as Array<any>).map((c) => ({
      a: Number(c.a),
      b: Number(c.b),
      centerA: String(c.centerA),
      centerB: String(c.centerB),
    })),
    definedCenters: Object.values(hd.centers)
      .filter((c: any) => c.defined)
      .map((c: any) => String(c.name)),
  };
}

export function evaluateResonanceTimeGate(params: {
  authIdentity: string;
  profile: CalculatedPersonalProfile | null;
  targetAppId: string;
  timeGateEnforced: boolean;
  at?: Date;
}) {
  const app =
    AUTOMIND_APP_REGISTRY.find((a) => a.id === params.targetAppId) ??
    AUTOMIND_APP_REGISTRY.find((a) => a.id === 'app-lunar-chamber')!;
  const availability = evaluateAppAvailability({
    app,
    profile: params.profile,
    timeGateEnforced: params.timeGateEnforced,
    at: params.at,
  });
  return {
    authIdentity: params.authIdentity,
    authSatisfied: params.authIdentity !== 'guest',
    authorizationLayer: 'server-identity-separate-from-resonance',
    resonanceEligibility: availability,
    accessGrantedByResonance: availability.launchPermitted,
    gateReason: availability.explanation,
    targetAppId: app.id,
  };
}

/**
 * Executes a real domain operation for a resonance-gated application,
 * re-enforcing live positional eligibility at execution time (not just at launch).
 */
export function executeResonanceGatedAction(params: {
  app: AutoMindAppSpec;
  profile: CalculatedPersonalProfile | null;
  timeGateEnforced: boolean;
  actionInput?: string;
  at?: Date;
}): {
  ok: boolean;
  lockedByResonance?: boolean;
  availability: EvaluatedAppAvailability;
  executionSummary?: string;
  positionalOutput?: Record<string, unknown>;
} {
  const now = params.at ?? new Date();
  const availability = evaluateAppAvailability({
    app: params.app,
    profile: params.profile,
    timeGateEnforced: params.timeGateEnforced,
    at: now,
  });

  if (!availability.launchPermitted) {
    return {
      ok: false,
      lockedByResonance: true,
      availability,
    };
  }

  const liveChart = calculateResonanceChartAt(now);
  const lead = availability.activeRelationships[0] ?? null;

  if (params.app.id === 'app-lunar-chamber') {
    const moon = liveChart.personalityGates.find((g) => g.body === 'Moon');
    const summary = moon
      ? `Recorded live Lunar Transit snapshot: Moon in Gate ${moon.gate}.${moon.line} (${moon.hexagramName}, Color ${moon.color} · Tone ${moon.tone} · Base ${moon.base}/5, ${moon.zodiacSign})${lead ? ` — coupled with natal Gate ${lead.natalGate}` : ''}.`
      : 'Recorded live Lunar Observation Chamber entry.';
    return {
      ok: true,
      availability,
      executionSummary: summary,
      positionalOutput: {
        recordedAt: now.toISOString(),
        lunarActivation: moon ?? null,
        activeRelationships: availability.activeRelationships,
        observationNote: params.actionInput?.trim() || null,
      },
    };
  }

  if (params.app.id === 'app-harmonic-studio') {
    const innerBodies = liveChart.personalityGates.filter((g) =>
      ['Sun', 'Mercury', 'Venus'].includes(g.body)
    );
    const summary = `Synthesized Harmonic Channel study across ${innerBodies.map((b) => `${b.body} ${b.gate}.${b.line} (B${b.base})`).join(' · ')}${lead?.channelLabel ? ` completing Channel ${lead.channelLabel}` : ''}.`;
    return {
      ok: true,
      availability,
      executionSummary: summary,
      positionalOutput: {
        recordedAt: now.toISOString(),
        harmonicBodies: innerBodies,
        activeRelationships: availability.activeRelationships,
        studioPrompt: params.actionInput?.trim() || null,
      },
    };
  }

  if (params.app.id === 'app-solar-composer') {
    const sun = liveChart.personalityGates.find((g) => g.body === 'Sun');
    const earth = liveChart.personalityGates.find((g) => g.body === 'Earth');
    const summary = `Composed Solar/Earth Arc polarity: Sun ${sun?.gate ?? '—'}.${sun?.line ?? '—'} (Base ${sun?.base ?? '—'}/5) ↔ Earth ${earth?.gate ?? '—'}.${earth?.line ?? '—'} (Base ${earth?.base ?? '—'}/5)${lead?.channelLabel ? ` locking Channel ${lead.channelLabel}` : ''}.`;
    return {
      ok: true,
      availability,
      executionSummary: summary,
      positionalOutput: {
        recordedAt: now.toISOString(),
        sun,
        earth,
        activeRelationships: availability.activeRelationships,
        compositionInput: params.actionInput?.trim() || null,
      },
    };
  }

  return {
    ok: true,
    availability,
    executionSummary: `Executed ${params.app.name} positional operation at ${now.toISOString()}.`,
    positionalOutput: {
      recordedAt: now.toISOString(),
      activeRelationships: availability.activeRelationships,
      input: params.actionInput?.trim() || null,
    },
  };
}

export { PLANETARY_BODIES };
