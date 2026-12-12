export type BantuNounClass =
  | 'mu-1' // Class 1: Singular Agentive Service / Actor
  | 'ba-2' // Class 2: Multi-Agent Ensemble / Composite System
  | 'mu-3' // Class 3: Structural Channel / Data Pipeline
  | 'mi-4' // Class 4: Hypergraph Mesh / Network Flow
  | 'ki-7' // Class 7: Executable Tool / Module / Function
  | 'vi-8' // Class 8: Toolkit / Library / Multi-module Package
  | 'bu-14' // Class 14: Abstract Symbolic Rule / Invariant / Law
  | 'ku-15' // Class 15: Process / Action / Transformation
  | 'pa-16' // Class 16: Locative Surface / Mounted Endpoint Locus
  | 'ku-17' // Class 17: Locative Trajectory / Semantic Route Vector
  | 'mu-18'; // Class 18: Locative Interior / Isolated Sandbox Scope

export type BantuExtension =
  | 'a' // Neutral base stem
  | 'is' // Causative: executes, compiles, induces transformation
  | 'ik' // Stative/Potential: testable, verifiable, mountable
  | 'an' // Reciprocal: bidirectional composition / binding
  | 'ul' // Reversive: rollback, repair, decomposition
  | 'il'; // Applicative: goal-directed, context-targeted

export type SemanticSpaceLocus = 'pa-mount' | 'ku-flow' | 'mu-scope' | 'bu-law' | 'ki-bench';

export interface MorphologicalSignature {
  nounClass: BantuNounClass;
  classPrefix: string;
  root: string;
  extensions: BantuExtension[];
  surfaceForm: string;
  semanticDomain: string;
  valency: number;
}

export interface ConstituentIdentity {
  intrinsicKind: 'primitive' | 'module' | 'rule' | 'service' | 'ingested' | 'composite' | 'goal';
  rootSignature: string;
  baseTypeSignature: {
    input: string;
    output: string;
  };
}

export interface RelationalCapability {
  capability: string;
  acquiredViaEdgeId: string;
  sourceAddress: string;
  extension: BantuExtension;
  contextLocus: SemanticSpaceLocus;
}

export interface ConstituentNode {
  id: string;
  ontologicalAddress: string;
  name: string;
  morphology: MorphologicalSignature;
  locus: SemanticSpaceLocus;
  identity: ConstituentIdentity;
  relationalCapabilities: RelationalCapability[];
  version: number;
  epoch: number;
  lineageHash: string;
  parentAddresses: string[];
  codePath?: string;
  mountSlug?: string;
  mounted: boolean;
  executable: boolean;
  status: 'active' | 'mounted' | 'unresolved' | 'deprecated' | 'failed';
  properties: Record<string, unknown>;
  invocationCount: number;
  createdAt: string;
  updatedAt: string;
}

export type HyperedgeKind =
  | 'composition'
  | 'dependency'
  | 'transformation'
  | 'causal'
  | 'event-subscription'
  | 'rule-governance'
  | 'lineage'
  | 'repair-recovery';

export interface Hyperedge {
  id: string;
  ontologicalAddress: string;
  kind: HyperedgeKind;
  extension: BantuExtension;
  roles: Record<string, string[]>;
  participantAddresses: string[];
  weight: number;
  provenance: string;
  createdAt: string;
}

export interface SymbolicRule {
  id: string;
  ontologicalAddress: string;
  name: string;
  morphology: MorphologicalSignature;
  antecedentDescription: string;
  antecedentConditions: Array<{
    field: string;
    operator: 'exists' | 'type' | 'gt' | 'lt' | 'eq' | 'regex' | 'ratio' | 'pattern';
    value: string | number | boolean;
  }>;
  consequentKind: 'transform' | 'normalize' | 'classify' | 'guard' | 'synthesis-bias';
  consequentCode: string;
  evidenceCount: number;
  contradictionsResolved: number;
  confidence: number;
  active: boolean;
  version: number;
  lineage: Array<{
    version: number;
    timestamp: string;
    reason: string;
    evidenceSampleCount: number;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface PlanStepRecord {
  stepIndex: number;
  phase:
    | 'resolve-objective'
    | 'identify-constraints'
    | 'discover-constituents'
    | 'detect-gaps'
    | 'plan-trajectory'
    | 'synthesize-missing'
    | 'compile-and-test'
    | 'recover-and-repair'
    | 'assemble-system'
    | 'register-and-mount';
  status: 'completed' | 'failed' | 'repaired' | 'skipped';
  detail: string;
  constituentAddresses: string[];
  durationMs: number;
}

export interface ExecutionPlanRecord {
  id: string;
  objective: string;
  targetAddress: string;
  status: 'succeeded' | 'recovered' | 'unresolved' | 'failed';
  strategyUsed: string;
  fallbackTriggered: boolean;
  failureReason?: string;
  missingConstraints?: string[];
  steps: PlanStepRecord[];
  producedAddresses: string[];
  mountedEndpoint?: string;
  createdAt: string;
}

export interface IngestedProjectRecord {
  id: string;
  name: string;
  ontologicalAddress: string;
  originalDir: string;
  completedDir: string;
  originalFiles: Array<{ path: string; content: string }>;
  completedFiles: Array<{ path: string; content: string }>;
  status?: 'completed' | 'unresolved' | 'failed';
  unresolvedDiagnostics?: Array<{
    file: string;
    reason: string;
    preservedOriginalPath: string;
  }>;
  analysis: {
    implementedCapabilities: string[];
    incompleteStubs: Array<{ file: string; symbol: string; reason: string }>;
    missingDependencies: string[];
    inferredExports: string[];
  };
  testResults: {
    passed: number;
    failed: number;
    details: Array<{ name: string; passed: boolean; output: string }>;
  };
  mountedSlug?: string;
  version: number;
  createdAt: string;
}

export interface SelfLogicSnapshot {
  id: string;
  fileName: string;
  version: number;
  reason: string;
  timestamp: string;
  testsPassed: boolean;
  rolledBack: boolean;
  codeHash: string;
  diffSummary: string;
}

export interface SelfLogicFileState {
  fileName: string;
  ontologicalAddress: string;
  version: number;
  content: string;
  lastModified: string;
  snapshots: SelfLogicSnapshot[];
}

export interface RuntimeEventRecord {
  id: string;
  cyclePhase: string;
  kind: 'ingest' | 'synthesize' | 'compile' | 'test' | 'recover' | 'learn' | 'self-edit' | 'mount' | 'route' | 'evolve';
  summary: string;
  addresses: string[];
  timestamp: string;
  success: boolean;
}

export interface MountedServiceInfo {
  slug: string;
  name: string;
  ontologicalAddress: string;
  endpointPath: string;
  methods: string[];
  description: string;
  constituentDependencies: string[];
  invocationCount: number;
  lastInvokedAt?: string;
  codePath: string;
}

export interface RuntimeOverviewSnapshot {
  epoch: number;
  evolutionCyclesCompleted: number;
  autoEvolveEnabled: boolean;
  llmDependencyPresent: false;
  constituents: ConstituentNode[];
  hyperedges: Hyperedge[];
  rules: SymbolicRule[];
  plans: ExecutionPlanRecord[];
  ingestedProjects: IngestedProjectRecord[];
  mountedServices: MountedServiceInfo[];
  selfLogicFiles: SelfLogicFileState[];
  events: RuntimeEventRecord[];
  unresolvedGoals: Array<{
    id: string;
    objective: string;
    missingConstraints: string[];
    evidenceInvestigated: string[];
    createdAt: string;
  }>;
}

export interface AcceptanceProbeResult {
  id: string;
  criterion: string;
  passed: boolean;
  durationMs: number;
  summary: string;
  evidence: Record<string, unknown>;
}

export type PrimitiveId = 'P1' | 'P2' | 'P3' | 'P4' | 'P5' | 'P6' | 'P7' | 'P8';

export interface CreatorProfileDoc {
  uid: string;
  displayName: string;
  handle: string;
  craft: string;
  primaryPrimitive: PrimitiveId;
  positionVector: number[];
  ontologicalAddress: string;
  bio: string;
  visibility: 'public';
  resonanceScore: number;
  solvedCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ResonancePostDoc {
  id: string;
  authorId: string;
  authorName: string;
  authorPrimaryPrimitive: PrimitiveId;
  kind: 'problem' | 'creation' | 'breakthrough';
  title: string;
  summary: string;
  demandVector: number[];
  targetPrimitive: PrimitiveId;
  visibility: 'public';
  status: 'open' | 'solved';
  resonanceCount: number;
  solutionCount: number;
  driveFileId?: string;
  driveFileName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SolutionStepDoc {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  primitiveApplied: PrimitiveId;
  stepTitle: string;
  formulaNote: string;
  residualDelta: number;
  createdAt?: unknown;
}

export interface ResonanceLinkDoc {
  id: string;
  fromUid: string;
  toUid: string;
  toName: string;
  resonanceScore: number;
  complementarityScore: number;
  sharedPrimitive: PrimitiveId;
  createdAt?: unknown;
}

export type HostInterfaceView = 'os' | 'bodygraph' | 'notebook' | 'gaming';

export interface HostSettings {
  activeInterfaceView: HostInterfaceView;
  houseSideMode: '12-house' | '8-house';
  timeGateEnforced: boolean;
  updatedAt: string;
}

export interface PhaseSpaceTransition {
  seq: number;
  timestamp: string;
  kind: 'enter' | 'step' | 'checkpoint' | 'unload' | 'reconstruct' | 'exit';
  fromCoordinates: string;
  toCoordinates: string;
  summary: string;
}

export interface PhaseSpaceNode {
  id: string;
  name: string;
  parentSpaceId: string | null;
  childSpaceIds: string[];
  enclosingContext: {
    outerDimension: 'Movement' | 'Evolution' | 'Being' | 'Design' | 'Space';
    innerDimension: 'Movement' | 'Evolution' | 'Being' | 'Design' | 'Space';
    orderedIntersectionKey: string;
    creisselsAnchorSlot: number;
    ownerIdentity: string;
    preservedInvariants: string[];
  };
  currentPosition: {
    stage: 'Movement' | 'Evolution' | 'Being' | 'Design' | 'Space';
    tick: number;
    coordinateKey: string;
    vector5d: [number, number, number, number, number];
  };
  residentAppId: string | null;
  status: 'active' | 'nested-paused' | 'unloaded-checkpointed';
  transitions: PhaseSpaceTransition[];
  createdAt: string;
  updatedAt: string;
}

export interface LinuxProcMemory {
  rssBytes: number;
  heapTotalBytes: number;
  heapUsedBytes: number;
  externalBytes: number;
  arrayBuffersBytes: number;
  procVmRssBytes: number | null;
  procVmHwmBytes: number | null;
  runtimeStoreDiskBytes: number;
  activeResidentBuffersBytes: number;
  symbolicRuntimeBytes: number;
  standaloneSymbolicRssBytes: number | null;
  viteDevMiddlewareActive: boolean;
  effectiveHostBytes: number;
  ceilingBytes: number;
  headroomBytes: number;
  utilizationPct: number;
  within384MbHostCeiling: boolean;
  within256MbHostCeiling: boolean;
  measuredAt: string;
}

export interface MemoryTelemetrySnapshots {
  baseline: LinuxProcMemory;
  peak: LinuxProcMemory;
  current: LinuxProcMemory;
  afterClose: LinuxProcMemory | null;
  afterReopen: LinuxProcMemory | null;
  evictionCount: number;
  rejectedAdmissionCount: number;
  loadedInMemoryAppsCount: number;
}

export interface ResidentRecord {
  id: string;
  name: string;
  category: 'resident-program' | 'lab-notebook' | 'host-workbench' | 'portal';
  phaseSpaceId: string;
  ontologicalAddress: string;
  status: 'open' | 'closed' | 'recovered-from-checkpoint';
  inMemoryResident: boolean;
  sourceOrigin?: 'standard' | 'ingested' | 'assembled';
  modulePath?: string;
  exportName?: string;
  packageVersion?: number;
  gasCanonicalKey?: string | null;
  morphologyScopeKey?: string | null;
  ephemeralWorkspaceDir?: string | null;
  sharedData: Record<string, unknown>;
  savedViews: Record<
    string,
    {
      viewId: string;
      label: string;
      scrollOffset: number;
      filterKey: string;
      savedAt: string;
    }
  >;
  activeBufferBytes: number;
  openTempHandles: string[];
  checkpointVersion: number;
  lastCheckpointAt: string | null;
  lastCheckpointHash: string | null;
  lastInterruptedRecoveryNote: string | null;
  history: Array<{
    action: 'open' | 'mutate' | 'checkpoint' | 'interrupted-checkpoint' | 'close' | 'reopen';
    timestamp: string;
    detail: string;
    memoryRssBytes: number;
  }>;
}

export interface PlanetaryActivation {
  body: string;
  gate: number;
  line: number;
  color: number;
  tone: number;
  base: number;
  zodiacSign: string;
  hexagramName: string;
}

export interface ChartTransitSnapshot {
  timestamp: string;
  personalityGates: PlanetaryActivation[];
  designGates: PlanetaryActivation[];
  gateProvenance: Record<number, 0 | 1 | 2 | 3>;
  activeChannels: Array<{ a: number; b: number; centerA: string; centerB: string }>;
  definedCenters: string[];
  coherenceScore: number;
  waveform64: number[];
}

export interface ResonanceTimeGateStatus {
  authIdentity: string;
  authSatisfied: boolean;
  timeGateEnforced: boolean;
  currentTransitSunGate: number;
  currentTransitEarthGate: number;
  transitCoherence: number;
  harmonicMatchesCount: number;
  accessGrantedByResonance: boolean;
  gateReason: string;
  targetAppId: string;
  candidateThresholdNote: string;
}

