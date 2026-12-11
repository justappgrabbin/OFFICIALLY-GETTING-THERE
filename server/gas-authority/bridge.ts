import crypto from 'node:crypto';
import { ExecutionAddressResolver } from './authorities/execution-spine/src/execution-address-resolver.mjs';
import { validateCanonicalAddress, canonicalAddressKey } from './authorities/execution-spine/src/canonical-address.mjs';
import { fineIndexForAddress, addressForFineIndex, TOTAL_FINE_UNITS } from './authorities/execution-spine/src/fine-index.mjs';
import * as generativeGrammar from './authorities/execution-spine/src/pure-synthia/state-space/generative-grammar.js';
import { CANON_REGISTRY } from './authorities/execution-spine/src/pure-synthia/engine/canon-registry.js';
import { DIMENSION_CANON, CANON_CONFLICTS, CANON_DIMENSION_CHAINS, SPACE_ROLE_MODELS } from './authorities/execution-spine/src/pure-synthia/state-space/dimension-canon.js';
import { StateSpace, DIMENSION_CLAIMS, MAWANGDUI_INTRA_OCTET_CLAIM } from './authorities/execution-spine/src/pure-synthia/state-space/mesh-state-space.js';
import { PhaseSpaceEngine } from './authorities/execution-spine/src/pure-synthia/engine/v2/phase_space_engine.js';
import { AutolingEngine } from './authorities/execution-spine/src/pure-synthia/automata/tools/tool-14-autoling.js';
import { SemanticAddressGenerator } from './extensions/generative-address-morphology/src/core/semantic-address.mjs';

export const GAS_AUTHORITY_COMMIT = 'ce1704d5d53d5729b499463f7eeaf5dcd5091550';
export const GAS_AUTHORITY_LINEAGE = 'Synthia-Generative-Address-Morphology-Integrated-v0.2.1-RUNNABLE';

export type AddressPlacementKind =
  | 'creator-authoritative'
  | 'execution-derived'
  | 'semantic-placement'
  | 'unresolved-candidate';

const executionResolver = new ExecutionAddressResolver({ degreeBands: 5, degreeSubdivisions: 29 });
const meshStateSpace = new StateSpace();
const phaseSpaceEngine = new PhaseSpaceEngine();
const autolingEngine = new AutolingEngine();
const experimentalSemanticGen = new SemanticAddressGenerator();

export interface ExecutionObservationInput {
  ok: boolean;
  path?: string | null;
  kind?: string | null;
  runtimeAdapter?: string | null;
  stdout?: string | null;
  returnValue?: unknown;
  error?: string | null;
  originalArtifactExecuted?: boolean;
}

export interface ExecutionAddressBridgeResult {
  placementKind: 'execution-derived';
  intrinsicSemanticClaim: false;
  provenanceSha256: string;
  primitiveDecomposition: {
    byteLength: number;
    bitLength: number;
    ones: number;
    zeros: number;
    parity: number;
    byteXor: number;
    byteSum: number;
    sixBitStateCount: number;
    primitiveHash: string;
  };
  rawExecutionKey: string;
  address: {
    planetary: number;
    dimension: 'Movement' | 'Evolution' | 'Being' | 'Design' | 'Space';
    gate: number;
    line: number;
    color: number;
    tone: number;
    base: number; // strictly 1..5
    degree: { band: number; subdivision: number; structure: string };
    minute: number;
    second: number;
    arcAxis: { arcUnit: number; axis: 'Vertical' | 'Horizontal' | 'Diagonal' };
    zodiac: number;
    house: number;
  };
  fineIndex: number;
  totalFineUnits: number;
  grammarSentence: string;
  meshNode: {
    gate: number;
    binary: number[];
    trigrams: { lower: string; upper: string };
  };
  observationHash: string;
}

/**
 * Descends an artifact to 6-bit primitives and derives a computational coordinate
 * ONLY from real execution evidence using the authoritative ExecutionAddressResolver.
 * Explicitly marks intrinsicSemanticClaim: false (provenance/execution != semantic meaning).
 */
export function resolveExecutionDerivedCoordinate(params: {
  name: string;
  content: string;
  type?: string;
  execution: ExecutionObservationInput;
}): ExecutionAddressBridgeResult {
  const provenanceSha256 = crypto.createHash('sha256').update(params.content).digest('hex');
  const artifact = {
    name: params.name,
    type: params.type ?? 'module',
    content: params.content,
  };
  const decomposition = executionResolver.descend(artifact);
  const resolved = executionResolver.resolve({
    artifact,
    execution: {
      ok: params.execution.ok,
      path: params.execution.path ?? null,
      kind: params.execution.kind ?? params.type ?? 'module',
      runtimeAdapter: params.execution.runtimeAdapter ?? 'automind-node-isolated',
      result: {
        engine: 'automind-native-host',
        stdout: params.execution.stdout ?? null,
        returnValue: params.execution.returnValue ?? null,
      },
      error: params.execution.error ?? null,
      evidence: {
        originalArtifactExecuted: params.execution.originalArtifactExecuted ?? true,
      },
    },
    decomposition: decomposition as unknown as null,
  });

  // Strict 5-base assertion (Section 14 binding owner correction)
  if (!Number.isInteger(resolved.address.base) || resolved.address.base < 1 || resolved.address.base > 5) {
    throw new RangeError(`Strict 5-base violation: got base=${resolved.address.base}`);
  }
  validateCanonicalAddress(resolved.address);

  const fineIdx = fineIndexForAddress({
    gate: resolved.address.gate,
    line: resolved.address.line,
    color: resolved.address.color,
    tone: resolved.address.tone,
    base: resolved.address.base,
    arcUnit: resolved.address.arcAxis.arcUnit,
  });

  const grammarSentence = generateAuthoritativeGrammarSentence({
    dimension: resolved.address.dimension,
    gate: resolved.address.gate,
    line: resolved.address.line,
    color: resolved.address.color,
    tone: resolved.address.tone,
    base: resolved.address.base,
    zodiac: resolved.address.zodiac,
    house: resolved.address.house,
    planetary: resolved.address.planetary,
  });

  const node = meshStateSpace.node(resolved.address.dimension, resolved.address.gate);

  return {
    placementKind: 'execution-derived',
    intrinsicSemanticClaim: false,
    provenanceSha256,
    primitiveDecomposition: {
      byteLength: decomposition.byteLength,
      bitLength: decomposition.bitLength,
      ones: decomposition.ones,
      zeros: decomposition.zeros,
      parity: decomposition.parity,
      byteXor: decomposition.byteXor,
      byteSum: decomposition.byteSum,
      sixBitStateCount: decomposition.sixBitStateCount,
      primitiveHash: String(decomposition.primitiveHash),
    },
    rawExecutionKey: resolved.key,
    address: resolved.address as ExecutionAddressBridgeResult['address'],
    fineIndex: fineIdx,
    totalFineUnits: TOTAL_FINE_UNITS,
    grammarSentence,
    meshNode: {
      gate: node.gate,
      binary: node.binary,
      trigrams: node.trigrams,
    },
    observationHash: resolved.derivation.observationHash,
  };
}

/**
 * Generates the 12-slot grammatical sentence directly via original generative-grammar.js.
 */
export function generateAuthoritativeGrammarSentence(coord: {
  dimension: string;
  gate: number;
  line: number;
  color: number;
  tone: number;
  base: number;
  zodiac: number;
  house: number;
  planetary: number;
}): string {
  if (coord.base < 1 || coord.base > 5) {
    throw new RangeError(`Base must be 1..5 (Section 14), got ${coord.base}`);
  }
  try {
    const out = generativeGrammar.generateSentence({
      dimension: coord.dimension,
      gate: coord.gate,
      line: coord.line,
      color: coord.color,
      tone: coord.tone,
      base: coord.base,
      zodiac: coord.zodiac,
      house: coord.house,
      planetary: coord.planetary,
    });
    if (typeof out === 'string' && out.trim()) return out;
  } catch {
    // Fallback strictly preserves slot reading without fabricating
  }
  return `[${coord.dimension}] Gate ${coord.gate}.${coord.line} (C${coord.color}.T${coord.tone}.B${coord.base}) · Zodiac ${coord.zodiac} · House ${coord.house}`;
}

/**
 * Inspects a resource via AutolingEngine + experimental donor SemanticAddressGenerator
 * (explicitly tagged as non-authoritative candidate evidence so it is NEVER confused
 * with creator-authoritative or canonical placement).
 */
export function inspectLinguisticAndCandidateEvidence(text: string): {
  autolingMorphology: {
    tokenCount: number;
    morphemeCount: number;
    detectedFeatures: string[];
  };
  experimentalCosineCandidate: {
    epistemicStatus: 'experimental-candidate-not-canonical';
    candidateDimension: string | null;
    candidateGate: number | null;
    note: string;
  };
} {
  const tokens = text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 16);
  const morphemes: unknown[] = [];
  const featureSet = new Set<string>();

  for (const tok of tokens.slice(0, 6)) {
    try {
      const m = autolingEngine.analyzeMorphology(tok);
      if (Array.isArray(m?.morphemes)) {
        morphemes.push(...m.morphemes);
        for (const seg of m.morphemes) {
          if (seg?.features && typeof seg.features === 'object') {
            for (const [k, v] of Object.entries(seg.features)) {
              if (v === true) featureSet.add(k);
            }
          }
        }
      }
    } catch {
      // Ignore unparseable token cleanly
    }
  }

  let candidateDimension: string | null = null;
  let candidateGate: number | null = null;
  try {
    const cand = experimentalSemanticGen.generate(text.slice(0, 240));
    const topCandidate = Array.isArray(cand?.addresses) ? cand.addresses[0] : null;
    candidateDimension = typeof topCandidate?.dimension === 'string' ? topCandidate.dimension : null;
    candidateGate = Number.isInteger(topCandidate?.gate) ? topCandidate.gate : null;
  } catch {
    // Non-fatal; candidate remains null
  }

  return {
    autolingMorphology: {
      tokenCount: tokens.length,
      morphemeCount: morphemes.length,
      detectedFeatures: Array.from(featureSet),
    },
    experimentalCosineCandidate: {
      epistemicStatus: 'experimental-candidate-not-canonical',
      candidateDimension,
      candidateGate,
      note: 'Donor lexical cosine candidate kept strictly separate from creator-authoritative and execution-derived coordinates (Section 12).',
    },
  };
}

/**
 * Runs the authoritative PhaseSpaceEngine (5-stage deterministic composition)
 * alongside MeshStateSpace node projection, preserving explicit epistemic claim status.
 */
export function runAuthoritativePhaseSpaceStep(params: {
  stateId: string;
  vector5d: [number, number, number, number, number];
  tick: number;
  dimension: 'Movement' | 'Evolution' | 'Being' | 'Design' | 'Space';
  gate?: number;
}) {
  const composed = phaseSpaceEngine.compose(
    {
      id: params.stateId,
      vector: [...params.vector5d],
    },
    { tick: params.tick }
  );

  const finalState = composed?.finalState as { vector?: number[] } | undefined;
  const rawVec: number[] = Array.isArray(finalState?.vector)
    ? finalState.vector
    : params.vector5d;
  const normalized5d: [number, number, number, number, number] = [0, 1, 2, 3, 4].map((i) =>
    Number(Math.max(0, Math.min(1, Number(rawVec[i] ?? params.vector5d[i] ?? 0))).toFixed(4))
  ) as [number, number, number, number, number];

  const gate = params.gate && params.gate >= 1 && params.gate <= 64 ? params.gate : ((params.tick % 64) + 1);
  const meshNode = meshStateSpace.node(params.dimension, gate);
  const dimClaim = DIMENSION_CLAIMS[params.dimension] ?? null;

  return {
    engineAuthority: `${GAS_AUTHORITY_LINEAGE}/engine/v2/phase_space_engine.js`,
    transformClaimStatus: 'EXPERIMENTAL_DONOR_TRANSFORM' as const,
    finalVector5d: normalized5d,
    stageCount: Array.isArray(composed?.trace) ? composed.trace.length : 5,
    stageNames: Array.isArray(composed?.trace)
      ? composed.trace.map((t: { stage?: string; operator?: string }) => String(t.stage ?? t.operator ?? 'stage'))
      : ['Movement', 'Evolution', 'Being', 'Design', 'Space'],
    meshNode: {
      dimension: params.dimension,
      gate: meshNode.gate,
      binary: meshNode.binary,
      trigrams: meshNode.trigrams,
      dimensionClaim: dimClaim,
    },
  };
}

export function getGasAuthorityCanonAudit() {
  const canonEntries = typeof CANON_REGISTRY.list === 'function' ? CANON_REGISTRY.list() : [];
  return {
    commitSha: GAS_AUTHORITY_COMMIT,
    lineage: GAS_AUTHORITY_LINEAGE,
    totalFineUnits: TOTAL_FINE_UNITS,
    slotGrammar12Count: Array.isArray(generativeGrammar.SLOT_GRAMMAR)
      ? generativeGrammar.SLOT_GRAMMAR.length
      : Object.keys(generativeGrammar.SLOT_GRAMMAR ?? {}).length,
    emergentClosurePresent: Boolean(generativeGrammar.EMERGENT_CLOSURE),
    canonEntryCount: Array.isArray(canonEntries) ? canonEntries.length : 0,
    canonConflicts: CANON_CONFLICTS,
    spaceRoleModels: SPACE_ROLE_MODELS,
    dimensionChains: CANON_DIMENSION_CHAINS,
    meshDimensionClaims: DIMENSION_CLAIMS,
    mawangduiIntraOctetClaim: MAWANGDUI_INTRA_OCTET_CLAIM,
    dimensionCanonSummary: Object.keys(DIMENSION_CANON ?? {}),
  };
}

export { validateCanonicalAddress, canonicalAddressKey, fineIndexForAddress, addressForFineIndex, TOTAL_FINE_UNITS };
