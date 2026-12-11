import fs from 'node:fs';
import type { CalculatedPersonalProfile } from '../resonance-network/nodeRuntimeBridge.ts';
import type { ConstituentNode } from '../../src/types/runtime.ts';
import {
  analyzeConstituentMorphology,
  checkMorphologicalCompositionCompatibility,
  type ConstituentMorphologyProfile,
} from './creissels.ts';
import { BLACK_BOOK_DIMENSIONS, type BlackBookDimension } from './dimensional.ts';
import { resolveComputationalGasAddress } from './generativeAddress.ts';
import type { HypergraphStore } from './hypergraph.ts';
import type { NestedPhaseSpaceManager } from './phaseSpace.ts';
import type { ResidencyManager } from './residency.ts';
import type { RuntimeMounter } from './runtimeMounter.ts';
import { compileTypeScriptModule, runIsolatedModuleExecution } from './sandbox.ts';
import {
  MODULES_DIR,
  RUNTIME_ROOT,
  atomicWriteFile,
  resolveConfinedPath,
  sanitizeSlug,
  sha256Short,
} from './storage.ts';

/**
 * Personalized Generative Construction Engine
 *
 * Uses AutoMind's three foundational mechanics — Bantu/Creissels Morphology,
 * Semantic SpaceTime (5-Dimensional nested phase spaces), and the Canonical
 * 5-Base Generative Address System — to inspect existing constituents and
 * scaffolding, complete/adapt/compose them for a specific individual and
 * context, execute & functionally verify the constructed module, preserve
 * originals and derivation lineage, and register the result so it can
 * participate in subsequent compositions.
 */

export type ConstructionContextKind =
  | 'decision-clarity'
  | 'scientific-investigation'
  | 'collaborative-exchange'
  | 'workflow-completion'
  | 'recursive-composition';

export interface ResourceScaffoldSpec {
  id: string;
  name: string;
  domain: string;
  description: string;
  primaryDimension: BlackBookDimension;
  compatibleContexts: ConstructionContextKind[];
  capabilities: string[];
  originalSource: string;
  sampleInput: Record<string, unknown>;
}

export interface ConstituentLineageEntry {
  constituentId: string;
  name: string;
  kind: 'scaffold' | 'hypergraph-constituent' | 'prior-composition' | 'native-engine';
  ontologicalAddress: string;
  morphologyScopeKey: string;
  inheritedProperties: string[];
}

export interface ConstructedArtifactVersion {
  version: number;
  createdAt: string;
  contextKind: ConstructionContextKind;
  contextSummary: string;
  sourceCode: string;
  gasCanonicalKey: string | null;
  verifiedOutput: unknown;
  testsPassed: boolean;
}

export interface PersonalizedCompositionRecord {
  id: string;
  slug: string;
  name: string;
  ownerUserId: string;
  ownerDisplayName: string;
  contextKind: ConstructionContextKind;
  contextPrompt: string;
  transformationKind: 'completed-scaffold' | 'adapted-resource' | 'composed-constituents' | 'recursive-composition';
  dimension: BlackBookDimension;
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
  constituentLineage: ConstituentLineageEntry[];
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
  modulePath: string;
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
  versions: ConstructedArtifactVersion[];
  createdAt: string;
  updatedAt: string;
}

export const EXISTING_SCAFFOLDS: readonly ResourceScaffoldSpec[] = [
  {
    id: 'scaffold-decision-compass',
    name: 'Personal Decision & Transit Compass Scaffold',
    domain: 'decision-support',
    description:
      'Adaptable scaffolding for evaluating a real decision or opportunity against an individual’s authority, active gates, and current transit field.',
    primaryDimension: 'Being',
    compatibleContexts: ['decision-clarity', 'collaborative-exchange'],
    capabilities: ['authority-alignment', 'transit-check', 'actionable-guidance'],
    originalSource: `// Original uncompleted scaffold — preserved intact
export function evaluateDecision(input: { question: string; options?: string[]; urgency?: string }) {
  // Incomplete scaffold: returns raw input without personalized authority or gate weighting
  return { status: 'incomplete-scaffold', question: input?.question ?? '' };
}
`,
    sampleInput: {
      question: 'Should I launch the collaborative research sprint this week or wait for clarity?',
      options: ['Launch now', 'Refine scope for 48 hours', 'Co-design with a resonant partner'],
      urgency: 'medium',
    },
  },
  {
    id: 'scaffold-lab-protocol',
    name: 'Empirical Observation & Hypothesis Protocol Scaffold',
    domain: 'scientific-lab',
    description:
      'Adaptable scientific protocol scaffold that converts lived observations and metrics into structured falsifiable experiment summaries.',
    primaryDimension: 'Design',
    compatibleContexts: ['scientific-investigation', 'workflow-completion'],
    capabilities: ['hypothesis-scoring', 'metric-aggregation', 'evidence-tracking'],
    originalSource: `// Original uncompleted scaffold — preserved intact
export function analyzeProtocol(input: { hypothesis: string; readings?: number[]; notes?: string }) {
  // Incomplete scaffold: requires statistical aggregation & falsifiability framing
  return { status: 'incomplete-scaffold', hypothesis: input?.hypothesis ?? '' };
}
`,
    sampleInput: {
      hypothesis: 'Emotional clarity increases after a 24-hour waiting interval on Gate 30 transits',
      readings: [6, 7, 8, 9, 8],
      notes: 'Observed steady coherence across five sessions',
    },
  },
  {
    id: 'scaffold-pod-exchange',
    name: 'Resonance Pod & Opportunity Matcher Scaffold',
    domain: 'social-network',
    description:
      'Adaptable collaboration scaffold structuring Harmony (identical line) vs. Resonance (1-4, 2-5, 3-6) exchange briefs between peers.',
    primaryDimension: 'Space',
    compatibleContexts: ['collaborative-exchange', 'decision-clarity'],
    capabilities: ['harmony-resonance-split', 'exchange-brief', 'role-clarity'],
    originalSource: `// Original uncompleted scaffold — preserved intact
export function composeExchange(input: { topic: string; peerLine?: number; selfLine?: number; goals?: string[] }) {
  // Incomplete scaffold: requires qualitative Harmony vs Resonance framing
  return { status: 'incomplete-scaffold', topic: input?.topic ?? '' };
}
`,
    sampleInput: {
      topic: 'Co-building an open ephemeris instrument',
      selfLine: 1,
      peerLine: 4,
      goals: ['Share verified datasets', 'Publish open notebook findings'],
    },
  },
  {
    id: 'scaffold-record-pipeline',
    name: 'Structured Resource Normalization & Verification Scaffold',
    domain: 'workflow-engineering',
    description:
      'Adaptable data workflow scaffold combining field normalization, numeric summarization, and schema contract validation.',
    primaryDimension: 'Movement',
    compatibleContexts: ['workflow-completion', 'scientific-investigation'],
    capabilities: ['record-normalization', 'numeric-stats', 'contract-validation'],
    originalSource: `// Original uncompleted scaffold — preserved intact
export function runPipeline(input: { records?: Array<Record<string, unknown>>; requiredKeys?: string[] }) {
  // Incomplete scaffold: needs normalization, summary metrics, and contract checks
  return { status: 'incomplete-scaffold', count: Array.isArray(input?.records) ? input.records.length : 0 };
}
`,
    sampleInput: {
      records: [
        { session_name: 'Alpha', clarity_score: '8', duration_min: '45' },
        { session_name: 'Beta', clarity_score: '9', duration_min: '60' },
      ],
      requiredKeys: ['sessionName', 'clarityScore'],
    },
  },
];

const COMPOSITIONS_FILE = resolveConfinedPath(RUNTIME_ROOT, 'personalized-compositions.json');

function selectDimensionFromContext(
  contextKind: ConstructionContextKind,
  profile: CalculatedPersonalProfile | null,
  scaffold: ResourceScaffoldSpec
): BlackBookDimension {
  if (contextKind === 'workflow-completion') return 'Movement';
  if (contextKind === 'scientific-investigation') return 'Design';
  if (contextKind === 'collaborative-exchange') return 'Space';
  if (contextKind === 'decision-clarity') return profile?.humanDesign.authority === 'Emotional' ? 'Evolution' : 'Being';
  const validNames = BLACK_BOOK_DIMENSIONS.map((d) => d.name);
  return validNames.includes(scaffold.primaryDimension) ? scaffold.primaryDimension : 'Evolution';
}

function buildPersonalizedModuleSource(params: {
  slug: string;
  name: string;
  contextKind: ConstructionContextKind;
  contextPrompt: string;
  dimension: BlackBookDimension;
  profile: CalculatedPersonalProfile | null;
  liveSunGate: number | null;
  lineage: ConstituentLineageEntry[];
  priorCompositionOutputSummary?: string | null;
}): string {
  const hdType = params.profile?.humanDesign.type ?? 'Unconfigured Explorer';
  const authority = params.profile?.humanDesign.authority ?? 'Self-Observed Evidence';
  const hdProfile = params.profile?.humanDesign.profile ?? 'Unconfigured';
  const dominantField = params.profile?.dominant?.field ?? 'General Systems';
  const anchorGates = params.profile
    ? params.profile.humanDesign.activeGates.slice(0, 6)
    : [];
  const ownerName = params.profile?.name ?? 'AutoMind User';
  const lineageNames = params.lineage.map((l) => l.name);
  const lineageAddresses = params.lineage.map((l) => l.ontologicalAddress);

  const authorityProtocol =
    authority.toLowerCase().includes('emotional')
      ? 'Ride the full emotional wave before locking irreversible commitments; compare clarity across two time points.'
      : authority.toLowerCase().includes('sacral')
      ? 'Test concrete yes/no responses against direct body energy rather than abstract mental pressure.'
      : authority.toLowerCase().includes('splenic')
      ? 'Honor immediate, quiet, in-the-moment intuitive clarity without over-repeating the prompt.'
      : authority.toLowerCase().includes('ego')
      ? 'Check whether your heart and material willpower genuinely stand behind the promise.'
      : 'Anchor the decision in direct observable evidence and lived feedback.';

  const safeMeta = JSON.stringify({
    name: params.name,
    slug: params.slug,
    ownerName,
    hdType,
    authority,
    hdProfile,
    dominantField,
    anchorGates,
    liveSunGate: params.liveSunGate,
    dimension: params.dimension,
    contextKind: params.contextKind,
    contextPrompt: params.contextPrompt,
    lineageNames,
    lineageAddresses,
    authorityProtocol,
    priorCompositionOutputSummary: params.priorCompositionOutputSummary ?? null,
  });

  if (params.contextKind === 'decision-clarity') {
    return `// AutoMind Personalized Construction — Context: decision-clarity
// Preserves constituent lineage & individual authority mechanics (Zero-LLM deterministic)
const META = ${safeMeta};

export function execute(input: { question?: string; options?: string[]; urgency?: string } = {}) {
  const question = String(input.question || META.contextPrompt || 'Clarify next meaningful step').trim();
  const options = Array.isArray(input.options) && input.options.length > 0
    ? input.options.map((o) => String(o).trim()).filter(Boolean)
    : ['Proceed incrementally', 'Pause for observation', 'Collaborate via Resonance Network'];
  const urgency = String(input.urgency || 'normal').toLowerCase();
  const waitRecommended = META.authority.toLowerCase().includes('emotional') && urgency !== 'emergency';

  const evaluatedOptions = options.map((opt, idx) => {
    const lowers = opt.toLowerCase();
    const favorsClarity = lowers.includes('wait') || lowers.includes('refine') || lowers.includes('observe') || lowers.includes('clarity');
    const favorsAction = lowers.includes('launch') || lowers.includes('build') || lowers.includes('start');
    const favorsCollab = lowers.includes('partner') || lowers.includes('co-') || lowers.includes('collaborat');
    let alignmentNote = 'Neutral structural fit';
    if (waitRecommended && favorsClarity) alignmentNote = 'Aligned with Emotional Authority wave-clarity cadence';
    else if (!waitRecommended && favorsAction) alignmentNote = 'Aligned with direct responsive momentum';
    else if (favorsCollab) alignmentNote = 'Leverages positional mesh complementarity';
    return {
      rank: idx + 1,
      option: opt,
      alignmentNote,
    };
  });

  return {
    ok: true,
    constructedFor: META.ownerName,
    contextKind: META.contextKind,
    dimension: META.dimension,
    question,
    authorityGuidance: {
      hdType: META.hdType,
      authority: META.authority,
      profile: META.hdProfile,
      protocol: META.authorityProtocol,
      waitRecommended,
    },
    positionalContext: {
      dominantField: META.dominantField,
      anchorGates: META.anchorGates,
      liveSunGate: META.liveSunGate,
    },
    evaluatedOptions,
    recommendedAction: waitRecommended
      ? 'Record your initial feeling now, revisit after one emotional cycle, then commit.'
      : 'Select the option with the clearest immediate response and verify via small real-world test.',
    constituentLineage: META.lineageNames,
  };
}
`;
  }

  if (params.contextKind === 'scientific-investigation') {
    return `// AutoMind Personalized Construction — Context: scientific-investigation
const META = ${safeMeta};

export function execute(input: { hypothesis?: string; readings?: number[]; notes?: string } = {}) {
  const hypothesis = String(input.hypothesis || META.contextPrompt || 'Track positional transit effect').trim();
  const nums = (Array.isArray(input.readings) ? input.readings : [6, 7, 8]).map(Number).filter(Number.isFinite);
  const count = nums.length;
  const mean = count ? Number((nums.reduce((a, b) => a + b, 0) / count).toFixed(3)) : 0;
  const variance = count > 1
    ? Number((nums.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / (count - 1)).toFixed(3))
    : 0;
  const stdDev = Number(Math.sqrt(variance).toFixed(3));
  const min = count ? Math.min(...nums) : 0;
  const max = count ? Math.max(...nums) : 0;
  const evidenceState = count >= 10 && stdDev < 1.5 ? 'Replicated' : count >= 3 ? 'Observed' : 'Predicted';

  return {
    ok: true,
    constructedFor: META.ownerName,
    contextKind: META.contextKind,
    dimension: META.dimension,
    hypothesis,
    statistics: { count, mean, stdDev, min, max },
    evidenceState,
    falsificationCriterion: 'If subsequent blinded sessions drop below baseline mean by > 1 SD, revise or reject hypothesis.',
    personalizedInstrument: {
      dominantField: META.dominantField,
      anchorGates: META.anchorGates,
      liveSunGate: META.liveSunGate,
      authorityCheck: META.authorityProtocol,
    },
    notes: String(input.notes || ''),
    constituentLineage: META.lineageNames,
  };
}
`;
  }

  if (params.contextKind === 'collaborative-exchange') {
    return `// AutoMind Personalized Construction — Context: collaborative-exchange
const META = ${safeMeta};

function classifyLineRelation(a: number, b: number) {
  const la = Math.max(1, Math.min(6, Math.round(Number(a) || 1)));
  const lb = Math.max(1, Math.min(6, Math.round(Number(b) || 4)));
  if (la === lb) {
    return {
      relation: 'Harmony',
      pair: la + '-' + lb,
      qualitativeNote: 'Corresponding identical line positions share familiar structural vantage; complementarity depends on the specific Gate, hexagram, and shared context.',
    };
  }
  const diff = Math.abs(la - lb);
  if (diff === 3) {
    return {
      relation: 'Resonance',
      pair: Math.min(la, lb) + '-' + Math.max(la, lb),
      qualitativeNote: 'Complementary harmonic line positions (1-4, 2-5, or 3-6) bridge lower and upper trigrams; neither Resonance nor Harmony is universally superior.',
    };
  }
  return {
    relation: 'Cross-Line Contrast',
    pair: la + '-' + lb,
    qualitativeNote: 'Distinct line mechanics bring varied perspectives; ground collaboration in explicit shared milestones.',
  };
}

export function execute(input: { topic?: string; selfLine?: number; peerLine?: number; goals?: string[] } = {}) {
  const topic = String(input.topic || META.contextPrompt || 'Positional collaboration').trim();
  const profileLines = String(META.hdProfile || '1/3').split('/').map((n) => Number(n.trim()));
  const selfLine = Number(input.selfLine || profileLines[0] || 1);
  const peerLine = Number(input.peerLine || (selfLine <= 3 ? selfLine + 3 : selfLine - 3));
  const relationship = classifyLineRelation(selfLine, peerLine);
  const goals = Array.isArray(input.goals) && input.goals.length ? input.goals : ['Align on shared inquiry', 'Exchange verified artifacts'];

  return {
    ok: true,
    constructedFor: META.ownerName,
    contextKind: META.contextKind,
    dimension: META.dimension,
    topic,
    lineDynamics: relationship,
    exchangeRoles: {
      initiator: META.ownerName + ' (' + META.hdType + ', ' + META.authority + ')',
      anchorGates: META.anchorGates,
      goals,
    },
    constituentLineage: META.lineageNames,
  };
}
`;
  }

  // workflow-completion or recursive-composition
  return `// AutoMind Personalized Construction — Context: ${params.contextKind}
const META = ${safeMeta};

export function execute(input: { records?: Array<Record<string, unknown>>; requiredKeys?: string[]; note?: string } = {}) {
  const rawRecords = Array.isArray(input.records) ? input.records : [];
  const normalized = rawRecords.map((row) => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row || {})) {
      const camel = k.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
      out[camel] = typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : v;
    }
    return out;
  });

  const required = Array.isArray(input.requiredKeys) ? input.requiredKeys : [];
  const contractResults = normalized.map((row, idx) => {
    const missing = required.filter((k) => !(k in row) || row[k] === undefined || row[k] === null);
    return { index: idx, valid: missing.length === 0, missing };
  });

  const numericTotals: Record<string, { count: number; mean: number; sum: number }> = {};
  for (const row of normalized) {
    for (const [k, v] of Object.entries(row)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        const cur = numericTotals[k] || { count: 0, mean: 0, sum: 0 };
        cur.count += 1;
        cur.sum = Number((cur.sum + v).toFixed(4));
        cur.mean = Number((cur.sum / cur.count).toFixed(4));
        numericTotals[k] = cur;
      }
    }
  }

  return {
    ok: true,
    constructedFor: META.ownerName,
    contextKind: META.contextKind,
    dimension: META.dimension,
    normalizedCount: normalized.length,
    normalizedRecords: normalized,
    numericSummary: numericTotals,
    allContractsValid: contractResults.every((c) => c.valid),
    contractResults,
    composedOverPrior: META.priorCompositionOutputSummary,
    personalizedFocus: {
      dominantField: META.dominantField,
      anchorGates: META.anchorGates,
      authority: META.authority,
    },
    constituentLineage: META.lineageNames,
  };
}
`;
}

export class PersonalizedConstructor {
  private hypergraph: HypergraphStore;
  private mounter: RuntimeMounter;
  private phaseSpaces: NestedPhaseSpaceManager;
  private residency: ResidencyManager;
  private compositions: PersonalizedCompositionRecord[] = [];

  constructor(deps: {
    hypergraph: HypergraphStore;
    mounter: RuntimeMounter;
    phaseSpaces: NestedPhaseSpaceManager;
    residency: ResidencyManager;
  }) {
    this.hypergraph = deps.hypergraph;
    this.mounter = deps.mounter;
    this.phaseSpaces = deps.phaseSpaces;
    this.residency = deps.residency;
    this.load();
  }

  private load(): void {
    if (!fs.existsSync(COMPOSITIONS_FILE)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(COMPOSITIONS_FILE, 'utf8'));
      if (Array.isArray(parsed)) this.compositions = parsed;
    } catch {
      this.compositions = [];
    }
  }

  private save(): void {
    atomicWriteFile(COMPOSITIONS_FILE, JSON.stringify(this.compositions.slice(-50), null, 2));
  }

  listScaffolds(): readonly ResourceScaffoldSpec[] {
    return EXISTING_SCAFFOLDS;
  }

  listCompositions(ownerUserId?: string): PersonalizedCompositionRecord[] {
    const items = ownerUserId
      ? this.compositions.filter((c) => c.ownerUserId === ownerUserId || c.ownerUserId === 'local-user')
      : this.compositions;
    return [...items].reverse();
  }

  getComposition(idOrSlug: string): PersonalizedCompositionRecord | null {
    return this.compositions.find((c) => c.id === idOrSlug || c.slug === idOrSlug) ?? null;
  }

  async constructPersonalizedCapability(params: {
    ownerUserId: string;
    profile: CalculatedPersonalProfile | null;
    liveSunGate: number | null;
    contextKind: ConstructionContextKind;
    contextPrompt: string;
    scaffoldId?: string;
    parentCompositionIds?: string[];
    extraConstituentAddresses?: string[];
    customName?: string;
    customSampleInput?: Record<string, unknown>;
  }): Promise<PersonalizedCompositionRecord> {
    const scaffold =
      EXISTING_SCAFFOLDS.find((s) => s.id === params.scaffoldId) ??
      EXISTING_SCAFFOLDS.find((s) => s.compatibleContexts.includes(params.contextKind)) ??
      EXISTING_SCAFFOLDS[0];

    const parentComps = (params.parentCompositionIds ?? [])
      .map((pid) => this.getComposition(pid))
      .filter((c): c is PersonalizedCompositionRecord => Boolean(c));

    const isRecursive = parentComps.length > 0 || params.contextKind === 'recursive-composition';
    const dimension = selectDimensionFromContext(params.contextKind, params.profile, scaffold);

    // 1. Morphological analysis of scaffold & selected constituents via native Creissels engine
    const contextExtensions: string[] = [];
    if (isRecursive || params.contextKind === 'collaborative-exchange') contextExtensions.push('an');
    if (params.contextKind === 'decision-clarity' || params.contextKind === 'workflow-completion') {
      contextExtensions.push('is', 'il');
    }
    if (params.contextKind === 'scientific-investigation') contextExtensions.push('ik', 'is');

    const scaffoldMorph: ConstituentMorphologyProfile = analyzeConstituentMorphology({
      name: `${scaffold.id}-${params.contextKind}`,
      exports: ['execute', ...scaffold.capabilities],
      dependencies: parentComps.map((p) => p.slug),
      extensions: contextExtensions,
      status: 'active',
    });

    const allExecutableNodes = this.hypergraph.listNodes().filter((c) => c.executable);
    const extraSelected = (params.extraConstituentAddresses ?? [])
      .map((addr) => allExecutableNodes.find((n) => n.ontologicalAddress === addr || n.id === addr))
      .filter((n): n is ConstituentNode => Boolean(n));
    const selectedConstituents: ConstituentNode[] = [
      ...extraSelected,
      ...allExecutableNodes.filter((n) => !extraSelected.some((e) => e.id === n.id)),
    ].slice(0, 3);

    const morphProfiles: ConstituentMorphologyProfile[] = [
      scaffoldMorph,
      ...selectedConstituents.map((c) =>
        analyzeConstituentMorphology({
          name: c.name,
          exports: [c.identity.intrinsicKind, c.name],
          dependencies: c.parentAddresses,
          extensions: c.morphology.extensions.map((e) => String(e)),
          status: c.status,
        })
      ),
      ...parentComps.map((pc) =>
        analyzeConstituentMorphology({
          name: pc.slug,
          exports: ['execute', pc.contextKind, pc.dimension],
          dependencies: pc.constituentLineage.map((l) => l.constituentId),
          extensions: ['an', 'is'],
          status: 'mounted',
        })
      ),
    ];

    const compatibility = checkMorphologicalCompositionCompatibility(morphProfiles);

    // 2. Assemble full constituent lineage preserving original identities & inherited properties
    const lineage: ConstituentLineageEntry[] = [
      {
        constituentId: scaffold.id,
        name: scaffold.name,
        kind: 'scaffold',
        ontologicalAddress: `scaffold://${scaffold.domain}/${scaffold.id}`,
        morphologyScopeKey: scaffoldMorph.nonCommutativeScopeKey,
        inheritedProperties: [...scaffold.capabilities, `dimension:${scaffold.primaryDimension}`],
      },
      ...selectedConstituents.map((c) => ({
        constituentId: c.id,
        name: c.name,
        kind: 'hypergraph-constituent' as const,
        ontologicalAddress: c.ontologicalAddress,
        morphologyScopeKey: `${c.locus}::${c.identity.intrinsicKind}`,
        inheritedProperties: [c.identity.baseTypeSignature.input, c.identity.baseTypeSignature.output],
      })),
      ...parentComps.map((pc) => ({
        constituentId: pc.composableAsConstituentId,
        name: pc.name,
        kind: 'prior-composition' as const,
        ontologicalAddress: pc.gasAddress.canonicalKey ?? pc.mountedEndpoint,
        morphologyScopeKey: pc.morphologyProfile.scopeKey,
        inheritedProperties: [
          `prior-context:${pc.contextKind}`,
          `prior-dimension:${pc.dimension}`,
          `version:v${pc.currentVersion}`,
        ],
      })),
    ];

    const ownerTag = sanitizeSlug(params.profile?.name ?? params.ownerUserId).slice(0, 14);
    const contextTag = sanitizeSlug(params.contextKind).slice(0, 16);
    const shortId = sha256Short(`${params.ownerUserId}|${params.contextKind}|${params.contextPrompt}|${Date.now()}`);
    const slug = sanitizeSlug(`${contextTag}-${ownerTag}-${shortId.slice(0, 6)}`);
    const displayName =
      params.customName && params.customName.trim()
        ? params.customName.trim()
        : `${scaffold.name.replace(/ Scaffold$/i, '')} · ${
            params.profile ? params.profile.name : 'Personal'
          } (${params.contextKind.replace(/-/g, ' ')})`;

    const priorSummary =
      parentComps.length > 0
        ? `Composed recursively over ${parentComps.map((p) => `${p.name} (v${p.currentVersion})`).join(', ')}`
        : null;

    // 3. Construct personalized executable module
    const sourceCode = buildPersonalizedModuleSource({
      slug,
      name: displayName,
      contextKind: params.contextKind,
      contextPrompt: params.contextPrompt,
      dimension,
      profile: params.profile,
      liveSunGate: params.liveSunGate,
      lineage,
      priorCompositionOutputSummary: priorSummary,
    });

    // 4. Compile, persist to confined module paths, & ACTUALLY EXECUTE in isolated sandbox
    const compiled = await compileTypeScriptModule(sourceCode, 'ts');
    if (!compiled.ok) {
      throw new Error(`Personalized construction failed compilation: ${compiled.errors.join('; ')}`);
    }

    const tsPath = resolveConfinedPath(MODULES_DIR, `${slug}.ts`);
    const mjsPath = resolveConfinedPath(MODULES_DIR, `${slug}.mjs`);
    atomicWriteFile(tsPath, sourceCode);
    atomicWriteFile(mjsPath, compiled.compiledJs);

    const sampleInput = params.customSampleInput ?? scaffold.sampleInput;
    const execStart = Date.now();
    const execResult = await runIsolatedModuleExecution({
      moduleFilePath: mjsPath,
      exportName: 'execute',
      args: [sampleInput],
    });
    const durationMs = Date.now() - execStart;

    const outputObj =
      execResult.result && typeof execResult.result === 'object'
        ? (execResult.result as Record<string, unknown>)
        : {};

    const assertions = [
      {
        label: 'Isolated execution completed cleanly',
        passed: execResult.ok,
        detail: execResult.ok ? `Executed in ${durationMs} ms` : execResult.error ?? 'Execution failed',
      },
      {
        label: 'Output carries functional result payload (ok === true)',
        passed: outputObj.ok === true,
        detail: outputObj.ok === true ? 'Verified ok:true contract' : 'Missing ok:true contract',
      },
      {
        label: 'Preserves constituent derivation lineage',
        passed: Array.isArray(outputObj.constituentLineage) && outputObj.constituentLineage.length >= 1,
        detail: `${Array.isArray(outputObj.constituentLineage) ? outputObj.constituentLineage.length : 0} constituents traced`,
      },
      {
        label: 'Personalized to active individual & context',
        passed: outputObj.contextKind === params.contextKind && outputObj.dimension === dimension,
        detail: `Context=${String(outputObj.contextKind)} · Dimension=${String(outputObj.dimension)}`,
      },
    ];
    const allAssertionsPassed = assertions.every((a) => a.passed);

    // 5. Resolve Execution-Derived Canonical 5-Base GAS Address
    const gas = resolveComputationalGasAddress({
      name: displayName,
      content: sourceCode,
      executionSummary: `Personalized construction (${params.contextKind}) verified=${allAssertionsPassed}`,
      executionEvidence: {
        ok: execResult.ok && allAssertionsPassed,
        path: mjsPath,
        kind: 'personalized-composition',
        runtimeAdapter: 'automind-isolated-esm-sandbox',
        returnValue: execResult.result,
        originalArtifactExecuted: true,
      },
    });

    // 6. Register into Semantic SpaceTime (nested space preserving parent context & lineage)
    const phaseSpaceId = `sst-comp-${shortId.slice(0, 8)}`;
    try {
      this.phaseSpaces.enterNestedPhaseSpace({
        spaceId: phaseSpaceId,
        ownerIdentity: params.ownerUserId,
        stepNote: `${params.contextKind} (${dimension}, ${scaffoldMorph.nonCommutativeScopeKey}): ${params.contextPrompt.slice(0, 120)}`,
      });
    } catch {
      // Nested space already exists or parent fallback
    }

    // 7. Mount as live callable endpoint & register back into Hypergraph (recursive composability!)
    const mounted = this.mounter.mountCompiledService({
      slug,
      name: displayName,
      description: `Personalized ${params.contextKind} composition (${dimension})`,
      ontologicalAddress: gas.canonicalKey ?? `sst://ku-flow/${slug}`,
      modulePath: mjsPath,
      exportName: 'execute',
      constituentDependencies: lineage.map((l) => l.constituentId),
    });

    const registeredNode = this.hypergraph.registerConstituent({
      name: slug,
      identity: {
        intrinsicKind: 'composite',
        rootSignature: `personalized:${slug}`,
        baseTypeSignature: { input: 'Record<string, unknown>', output: 'PersonalizedExecutionResult' },
      },
      locus: 'ku-flow',
      extensions: scaffoldMorph.valencyChain.map((op) =>
        op === 'C' ? 'is' : op === 'A' ? 'il' : op === 'R' ? 'an' : op === 'S' ? 'ik' : 'ul'
      ),
      codePath: mjsPath,
      executable: true,
      properties: {
        ownerUserId: params.ownerUserId,
        contextKind: params.contextKind,
        dimension,
        gasCanonicalKey: gas.canonicalKey,
        lineage,
      },
    });

    // 8. Register as real executable Resident in ResidencyManager
    const resident = this.residency.registerExecutableResident({
      residentId: `res-pers-${shortId.slice(0, 8)}`,
      name: displayName,
      phaseSpaceId,
      ontologicalAddress: gas.canonicalKey ?? mounted.endpoint,
      sourceOrigin: 'assembled',
      modulePath: mjsPath,
      exportName: 'execute',
      packageVersion: 1,
      gasCanonicalKey: gas.canonicalKey,
      morphologyScopeKey: scaffoldMorph.nonCommutativeScopeKey,
      summaryNote: `${params.contextKind} (${dimension}) · ${lineage.length} constituents`,
    });

    const now = new Date().toISOString();
    const record: PersonalizedCompositionRecord = {
      id: `comp-${shortId.slice(0, 10)}`,
      slug,
      name: displayName,
      ownerUserId: params.ownerUserId,
      ownerDisplayName: params.profile?.name ?? params.ownerUserId,
      contextKind: params.contextKind,
      contextPrompt: params.contextPrompt,
      transformationKind: isRecursive
        ? 'recursive-composition'
        : parentComps.length === 0 && params.scaffoldId
        ? 'completed-scaffold'
        : 'composed-constituents',
      dimension,
      morphologyProfile: {
        scopeKey: scaffoldMorph.nonCommutativeScopeKey,
        agreementClass: scaffoldMorph.nounClassConcord,
        operators: scaffoldMorph.valencyChain,
        creisselsCenterAnchor: scaffoldMorph.ownerCenterAnchor ?? 'Unassigned',
        compatibilityVerified: compatibility.compatible,
        compatibilityNotes: [
          `Ordered valency formula: ${compatibility.orderedValencyFormula}`,
          ...compatibility.diagnostics,
        ],
      },
      personalizationBasis: {
        personalized: Boolean(params.profile),
        hdType: params.profile?.humanDesign.type ?? null,
        authority: params.profile?.humanDesign.authority ?? null,
        profile: params.profile?.humanDesign.profile ?? null,
        dominantField: params.profile?.dominant?.field ?? null,
        anchorGates: params.profile?.humanDesign.activeGates.slice(0, 6) ?? [],
        liveSunGate: params.liveSunGate,
        rationale: params.profile
          ? `Tailored to ${params.profile.name} (${params.profile.humanDesign.type}, ${params.profile.humanDesign.authority} Authority, ${params.profile.humanDesign.profile}, dominant field: ${params.profile.dominant?.field ?? 'balanced'}) in ${dimension} dimension.`
          : `Constructed using structural ${dimension} mechanics; configure your birth chart in Settings for deeper positional personalization.`,
      },
      constituentLineage: lineage,
      gasAddress: {
        authorityMode: gas.authorityMode,
        canonicalKey: gas.canonicalKey,
        grammar12SlotSentence: gas.grammar12SlotSentence,
        contentSha256: gas.contentSha256,
        sourceAuthorityCommit: gas.sourceAuthorityCommit,
      },
      phaseSpaceId,
      residentId: resident.id,
      mountedEndpoint: mounted.endpoint,
      modulePath: mjsPath,
      sourceCode,
      originalSourcePreserved: scaffold.originalSource,
      functionalVerification: {
        executed: true,
        passed: allAssertionsPassed,
        durationMs,
        sampleInput,
        verifiedOutput: execResult.result,
        assertions,
      },
      composableAsConstituentId: registeredNode.id,
      currentVersion: 1,
      versions: [
        {
          version: 1,
          createdAt: now,
          contextKind: params.contextKind,
          contextSummary: params.contextPrompt,
          sourceCode,
          gasCanonicalKey: gas.canonicalKey,
          verifiedOutput: execResult.result,
          testsPassed: allAssertionsPassed,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    this.compositions.push(record);
    this.save();
    return record;
  }

  async rollbackComposition(idOrSlug: string, targetVersion: number): Promise<PersonalizedCompositionRecord> {
    const idx = this.compositions.findIndex((c) => c.id === idOrSlug || c.slug === idOrSlug);
    if (idx < 0) throw new Error(`Composition '${idOrSlug}' not found.`);
    const rec = this.compositions[idx];

    const sourceToRestore =
      targetVersion === 0
        ? rec.originalSourcePreserved
        : rec.versions.find((v) => v.version === targetVersion)?.sourceCode;

    if (!sourceToRestore) {
      throw new Error(`Version ${targetVersion} not found for '${rec.name}'.`);
    }

    const compiled = await compileTypeScriptModule(sourceToRestore, 'ts');
    if (!compiled.ok) {
      throw new Error(`Rollback compilation error: ${compiled.errors.join('; ')}`);
    }

    const tsPath = resolveConfinedPath(MODULES_DIR, `${rec.slug}.ts`);
    const mjsPath = resolveConfinedPath(MODULES_DIR, `${rec.slug}.mjs`);
    atomicWriteFile(tsPath, sourceToRestore);
    atomicWriteFile(mjsPath, compiled.compiledJs);

    this.mounter.mountCompiledService({
      slug: rec.slug,
      name: rec.name,
      description: `Rolled back to version ${targetVersion}`,
      ontologicalAddress: rec.gasAddress.canonicalKey ?? rec.mountedEndpoint,
      modulePath: mjsPath,
      exportName: 'execute',
      constituentDependencies: rec.constituentLineage.map((l) => l.constituentId),
    });

    const updated: PersonalizedCompositionRecord = {
      ...rec,
      sourceCode: sourceToRestore,
      currentVersion: targetVersion,
      updatedAt: new Date().toISOString(),
    };
    this.compositions[idx] = updated;
    this.save();
    return updated;
  }
}
