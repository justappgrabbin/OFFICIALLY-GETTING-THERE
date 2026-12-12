export type HostInterfaceView = 'os' | 'notebook' | 'bodygraph' | 'gaming';

export type ZodiacSystemKey = 'tropical' | 'sidereal' | 'draconic' | 'heliocentric';

export interface HostSettings {
  activeInterfaceView: HostInterfaceView;
  houseSideMode: '12-house' | '8-house';
  timeGateEnforced: boolean;
  defaultZodiac?: ZodiacSystemKey;
  clockStyle?: 'mandala' | 'compact';
  showDesktopIcons?: boolean;
  autonomousMaintenanceEnabled?: boolean;
  updatedAt: string;
  legacyAuditRecords?: Array<{
    recordedAt: string;
    sourceFile: string;
    legacyField: string;
    legacyValue: string;
    resolution: string;
  }>;
}

export interface BirthConfiguration {
  id?: string;
  userId: string;
  name: string;
  date: string;
  time: string;
  birthplace: string;
  timezone: string;
  timezoneOffset: number;
  lat: number;
  lon: number;
  updatedAt?: string;
}

export interface PlanetaryActivation {
  planet: string;
  side: 'Personality' | 'Design';
  longitude: number;
  zodiacSign: string;
  signDegree: number;
  minute: number;
  second: number;
  arcSubdivision: number;
  house12: number;
  house8: number;
  gate: number;
  keyword: string;
  hexagramName: string;
  fuxiBits: number[];
  line: number;
  lineArchetype: string;
  color: number;
  tone: number;
  base: number; // strictly 1..5
  center: string;
}

export interface PersonalResonanceProfile {
  id: string;
  userId: string;
  name: string;
  birthData: BirthConfiguration;
  savedAt: string;
  astrology: {
    tropical: {
      system: string;
      precision: string;
      positions: Array<{ planet: string; longitude: number; sign: string; degree: number }>;
      ascendant: { longitude: number; sign: string; degree: number };
      northNode: { longitude: number; sign: string; degree: number };
      southNode: { longitude: number; sign: string; degree: number };
      houses: Array<{ house: number; sign: string; cusp: number }>;
    };
    sidereal: {
      system: string;
      ayanamsa: number;
      positions: Array<{ planet: string; longitude: number; sign: string; degree: number }>;
      ascendant: { longitude: number; sign: string; degree: number };
      northNode: { longitude: number; sign: string; degree: number };
    };
    draconic: {
      system: string;
      positions: Array<{ planet: string; longitude: number; sign: string; degree: number }>;
      ascendant: { longitude: number; sign: string; degree: number };
      northNode: { longitude: number; sign: string; degree: number };
    };
    heliocentric?: {
      system: string;
      precision?: string;
      positions: Array<{ planet: string; longitude: number; sign: string; degree: number }>;
    };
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
    gateProvenance: Record<number, 1 | 2 | 3>;
    personality: PlanetaryActivation[];
    design: PlanetaryActivation[];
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

export interface LiveTransitState {
  at: string;
  activations: PlanetaryActivation[];
  gatesByPlanet: Record<string, PlanetaryActivation>;
}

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

export type ResonanceAvailabilityState =
  | 'available-now'
  | 'waiting-resonance'
  | 'missing-configuration'
  | 'unresolved-eligibility';

export interface EvaluatedAppAvailability {
  appId: string;
  name: string;
  shortName: string;
  subtitle: string;
  category: 'core' | 'network' | 'science' | 'native-runtime' | 'resonance-gated';
  iconKey: string;
  residentId: string;
  phaseSpaceId: string;
  state: ResonanceAvailabilityState;
  ruleAuthority?: 'always-open-core-tool' | 'demonstration-positional-rule' | 'unresolved-research-rule';
  registeredPositionalRequirements?: {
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

export interface NotebookEntry {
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

export interface LabExperimentEval {
  experiment: {
    id: string;
    field: string;
    gate: number;
    planet: string;
    title: string;
    hypothesis: string;
    metric: string;
    epistemicStatus: string;
  };
  natalActive: boolean;
  transitGateMatch: boolean;
  transit: PlanetaryActivation | null;
  fieldEnergy: number | null;
  status: 'active-window' | 'natal-gate-active' | 'transit-window' | 'baseline';
  transitAt: string;
}

export interface LabObservation {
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
    status: string;
  };
  transitAt: string;
}

export interface ResonanceMeshData {
  currentProfileRegistered: boolean;
  currentProfileSummary: {
    userId: string;
    name: string;
    hdType: string;
    profile: string;
    authority: string;
  } | null;
  peers: Array<{
    userId: string;
    name: string;
    hdType: string;
    authority: string;
    profile: string;
    incarnationCross: string;
    sunGate: number | null;
    sunLine: number | null;
    dominantField: string | null;
    definedCentersCount: number;
    resonance: {
      overall: number;
      compatibility: string;
      sharedGates: number[];
      electromagneticChannels: string[];
      electromagneticDetails: Array<{
        channel: string;
        centers: string;
        gateA: number;
        gateB: number;
      }>;
      topFields: Array<{ field: string; resonance: number; type: string }>;
    } | null;
  }>;
  posts: Array<{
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
  }>;
  harmonyVsResonance?: Array<{
    peerUserId: string;
    peerName: string;
    peerHdType: string;
    harmonyCount: number;
    resonanceCount: number;
    crossLineCount: number;
    neutralityNote: string;
    links: HarmonyResonanceLink[];
  }>;
  pods?: ResonancePodRecord[];
  dailyLogs?: DailyResonanceCheckIn[];
}

export interface CalculationAuditItem {
  id: string;
  module: string;
  status: string;
  summary: string;
  note: string;
}

export interface IndividualPositionMesh {
  positionIndex: number;
  positionKey: string;
  side: 'Personality' | 'Design';
  planet: string;
  gate: number;
  line: number;
  color: number;
  tone: number;
  base: number;
  wheelProvenanceCode: 1 | 2 | 3;
  center: string;
  keyword: string;
  hexagramName: string;
  zodiacSign: string;
  house12: number;
  house8: number;
  overlappingPositionsInSelf: string[];
  connectedPeers: Array<{
    userId: string;
    name: string;
    hdType: string;
    relationship: 'shared-gate' | 'channel-bridge';
    peerGate: number;
    peerLine?: number;
    lineDynamics?: 'Harmony' | 'Resonance' | 'Cross-Line';
    linePairLabel?: string;
    channelLabel?: string;
    centers?: string;
  }>;
  connectedApps: Array<{
    appId: string;
    name: string;
    state: string;
    linkKind: string;
  }>;
  connectedLabExperiments: Array<{
    id: string;
    title: string;
    field: string;
    planet: string;
  }>;
  connectedNotebookEntries: Array<{
    id: string;
    title: string;
    section: string;
  }>;
  connectedPosts: Array<{
    id: string;
    title: string;
    authorName: string;
    channelTopic: string;
  }>;
  connectedConstituents: Array<{
    ontologicalAddress: string;
    name: string;
    locus: string;
  }>;
  connectedPods?: Array<{
    id: string;
    name: string;
    topic: string;
    memberCount: number;
  }>;
  totalMeshConnections: number;
}

export interface PositionMeshesResponse {
  registered: boolean;
  totalPositions: number;
  uniqueGateMeshCount: number;
  overlappingGateCount: number;
  architectureNote: string;
  positions: IndividualPositionMesh[];
}

export interface HarmonyResonanceLink {
  gateA: number;
  lineA: number;
  gateB: number;
  lineB: number;
  planetA: string;
  planetB: string;
  sideA: 'Personality' | 'Design';
  sideB: 'Personality' | 'Design';
  relationKind: 'shared-gate' | 'channel-bridge';
  lineDynamics: 'Harmony' | 'Resonance' | 'Cross-Line';
  linePairLabel: string;
  channelLabel?: string;
  centers?: string;
  qualitativeNote: string;
}

export interface ResonancePodMessage {
  id: string;
  authorUserId: string;
  authorName: string;
  authorHdType: string;
  body: string;
  linkedGate: number | null;
  createdAt: string;
}

export interface ResonancePodRecord {
  id: string;
  name: string;
  theme: string;
  description: string;
  anchorGate: number | null;
  creatorUserId: string;
  creatorName: string;
  members: Array<{ userId: string; name: string; hdType: string; joinedAt: string }>;
  messages: ResonancePodMessage[];
  createdAt: string;
}

export interface DailyResonanceCheckIn {
  id: string;
  userId: string;
  logDate: string;
  resonanceLevel: number;
  clarityLevel: number;
  sunTransitGate: number;
  sunTransitLine: number;
  note: string;
  tags: string[];
  updatedAt: string;
}

export interface PositionalClockSnapshot {
  at: string;
  sun: PlanetaryActivation | null;
  earth: PlanetaryActivation | null;
  moon: PlanetaryActivation | null;
  northNode: PlanetaryActivation | null;
  zodiacSummary: {
    tropical: { sign: string; degree: number; longitude: number } | null;
    sidereal: { sign: string; degree: number; longitude: number } | null;
    draconic: { sign: string; degree: number; longitude: number } | null;
    heliocentric: { sign: string; degree: number; longitude: number } | null;
  };
  ayanamsa: number;
}

export interface PersonalizedCompositionRecord {
  id: string;
  slug: string;
  name: string;
  ownerUserId: string;
  ownerDisplayName: string;
  contextKind:
    | 'decision-clarity'
    | 'scientific-investigation'
    | 'collaborative-exchange'
    | 'workflow-completion'
    | 'recursive-composition';
  contextPrompt: string;
  transformationKind: string;
  dimension: string;
  morphologyProfile: {
    scopeKey: string;
    agreementClass: string;
    operators: string[];
    creisselsCenterAnchor: string;
    compatibilityVerified: boolean;
    compatibilityNotes: string[];
  };
  personalizationBasis: {
    personalized: boolean;
    hdType: string | null;
    authority: string | null;
    profile: string | null;
    dominantField: string | null;
    anchorGates: number[];
    liveSunGate: number | null;
    rationale: string;
  };
  constituentLineage: Array<{
    constituentId: string;
    name: string;
    kind: string;
    ontologicalAddress: string;
    morphologyScopeKey: string;
    inheritedProperties: string[];
  }>;
  gasAddress: {
    authorityMode: string;
    canonicalKey: string | null;
    grammar12SlotSentence: string | null;
    contentSha256: string;
    sourceAuthorityCommit: string;
  };
  phaseSpaceId: string;
  residentId: string;
  mountedEndpoint: string;
  sourceCode: string;
  originalSourcePreserved: string;
  functionalVerification: {
    executed: boolean;
    passed: boolean;
    durationMs: number;
    sampleInput: Record<string, unknown>;
    verifiedOutput: unknown;
    assertions: Array<{ label: string; passed: boolean; detail: string }>;
  };
  composableAsConstituentId: string;
  currentVersion: number;
  versions: Array<{
    version: number;
    createdAt: string;
    contextKind: string;
    contextSummary: string;
    gasCanonicalKey: string | null;
    testsPassed: boolean;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface InstalledSharedAppRecord {
  id: string;
  sourceLibraryId: string;
  slug: string;
  name: string;
  shortName: string;
  subtitle: string;
  category: 'science' | 'network' | 'core' | 'native-runtime';
  ownerUserId: string;
  ownerDisplayName: string;
  experientialKind: 'field-workbench' | 'pricing-engine' | 'custom-workbench';
  mountedEndpoint: string;
  residentId: string;
  phaseSpaceId: string;
  dimension: string;
  gasAddress: {
    authorityMode: string;
    canonicalKey: string | null;
    grammar12SlotSentence: string | null;
    contentSha256: string;
    sourceAuthorityCommit: string;
  };
  morphology: {
    scopeKey: string;
    agreementClass: string;
    orderedValencyFormula: string;
    compatibilityVerified: boolean;
    constituentFiles: Array<{
      relativePath: string;
      exports: string[];
      imports: string[];
      scopeKey: string;
      hadStubs: boolean;
      hadDefect: boolean;
    }>;
  };
  personalization: {
    personalized: boolean;
    hdType: string | null;
    authority: string | null;
    profile: string | null;
    dominantField: string | null;
    linkedGates: number[];
    linkedCenters: string[];
    summary: string;
  };
  crossInterfaceBindings: {
    os: { windowTitle: string; launchable: boolean };
    notebook: { labInstrumentTitle: string; linkedExperiments: string[] };
    bodygraph: { linkedGates: number[]; linkedCenters: string[]; portalDescription: string };
  };
  lifecycleSteps: Array<{
    stepNumber: number;
    title: string;
    status: 'passed' | 'repaired' | 'observed' | 'failed';
    detail: string;
    durationMs: number;
  }>;
  repairHistory: Array<{
    timestamp: string;
    file: string;
    faultCategory: string;
    observedFailure: string;
    repairApplied: string;
    verifiedAfterRepair: boolean;
    pipelineIds?: string[];
  }>;
  verificationOutput: unknown;
  sessionRuns: Array<{
    runAt: string;
    inputSummary: string;
    outputSummary: string;
    ok: boolean;
  }>;
  healthStatus: 'healthy' | 'recovered' | 'needs-attention';
  version: number;
  installedAt: string;
  updatedAt: string;
}

