import fs from 'node:fs';
import path from 'node:path';
import {
  BLACK_BOOK_DIMENSIONS,
  type BlackBookDimension,
  buildOrderedIntersection,
  mod,
} from './dimensional.ts';
import {
  getGasAuthorityCanonAudit,
  runAuthoritativePhaseSpaceStep,
} from '../gas-authority/bridge.ts';
import { RUNTIME_ROOT, atomicWriteFile, resolveConfinedPath, sha256Short } from './storage.ts';

/**
 * Nested Semantic SpaceTime Phase Spaces + 5-Stage Sequential Transform:
 *   Space(Design(Being(Evolution(Movement(state)))))
 * Adapted deterministically from justappgrabbin/Generative-address-system
 * (engine/v2/phase_space_engine.js, mesh-state-space.js, canon-registry.js).
 */

export interface PhaseSpaceTransition {
  seq: number;
  timestamp: string;
  kind: 'enter' | 'step' | 'checkpoint' | 'unload' | 'reconstruct' | 'exit';
  fromCoordinates: string;
  toCoordinates: string;
  summary: string;
}

export interface PhaseSpaceAppBookmark {
  appId: string;
  userId: string;
  phaseSpaceId: string;
  coordinateKey: string;
  gasKey?: string | null;
  savedAt: string;
  reason: string;
  workingState: Record<string, unknown>;
}

export interface PhaseSpaceNode {
  id: string;
  name: string;
  parentSpaceId: string | null;
  childSpaceIds: string[];
  enclosingContext: {
    outerDimension: BlackBookDimension;
    innerDimension: BlackBookDimension;
    orderedIntersectionKey: string;
    creisselsAnchorSlot: number;
    ownerIdentity: string;
    preservedInvariants: string[];
  };
  currentPosition: {
    stage: BlackBookDimension;
    tick: number;
    coordinateKey: string;
    vector5d: [number, number, number, number, number];
  };
  residentAppId: string | null;
  status: 'active' | 'nested-paused' | 'unloaded-checkpointed';
  appBookmarks?: Record<string, PhaseSpaceAppBookmark>;
  transitions: PhaseSpaceTransition[];
  createdAt: string;
  updatedAt: string;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 5-stage deterministic Phase Space Engine composition:
 * Space(Design(Being(Evolution(Movement(state)))))
 */
export function composeFiveStagePhaseTransform(params: {
  initialVector: [number, number, number, number, number];
  tick: number;
  seed?: number;
  outerDim?: number;
  innerDim?: number;
}): {
  stages: Array<{ dimension: BlackBookDimension; vector: [number, number, number, number, number]; note: string }>;
  finalVector: [number, number, number, number, number];
  intersectionKey: string;
} {
  const rng = mulberry32((params.seed ?? 0x9e3779b9) + params.tick);
  const v = [...params.initialVector] as [number, number, number, number, number];
  const intersection = buildOrderedIntersection(params.outerDim ?? 0, params.innerDim ?? 3);

  // 1. Movement: hypercube cyclic rotation scaled by tick
  const shift = mod(params.tick, 5);
  const moved: [number, number, number, number, number] = [
    v[mod(0 + shift, 5)],
    v[mod(1 + shift, 5)],
    v[mod(2 + shift, 5)],
    v[mod(3 + shift, 5)],
    v[mod(4 + shift, 5)],
  ];

  // 2. Evolution: deterministic seeded trajectory pull
  const pull = Number((0.05 + rng() * 0.12).toFixed(4));
  const evolved = moved.map((x, idx) =>
    Number(Math.max(0, Math.min(1, x * (1 - pull) + pull * (idx === intersection.innerIndex ? 0.92 : 0.45))).toFixed(4))
  ) as [number, number, number, number, number];

  // 3. Being: situate in ordered intersection center
  const being = evolved.map((x, idx) =>
    idx === intersection.outerIndex ? Number(Math.min(1, x + 0.08).toFixed(4)) : x
  ) as [number, number, number, number, number];

  // 4. Design: normalize & impose conservation structural sum
  const sum = being.reduce((a, b) => a + b, 0) || 1;
  const designed = being.map((x) => Number((x / sum).toFixed(4))) as [number, number, number, number, number];

  // Execute authoritative PhaseSpaceEngine + MeshStateSpace node projection (explicitly tagged as experimental donor transform)
  const authoritative = runAuthoritativePhaseSpaceStep({
    stateId: `phase-t${params.tick}`,
    vector5d: params.initialVector,
    tick: params.tick,
    dimension: intersection.outerDimension,
  });

  // 5. Space: blend authoritative phase-space engine projection with parent context
  const mean = designed.reduce((a, b) => a + b, 0) / 5;
  const spaced = designed.map((x, i) =>
    Number(
      Math.max(
        0,
        Math.min(1, 0.7 * x + 0.15 * mean + 0.15 * authoritative.finalVector5d[i])
      ).toFixed(4)
    )
  ) as [number, number, number, number, number];

  return {
    stages: [
      { dimension: 'Movement', vector: moved, note: `Rotated coordinates mod 5 (shift=${shift}) [accepted arithmetic]` },
      { dimension: 'Evolution', vector: evolved, note: `Deterministic seeded pull (${pull}) [experimental donor transform]` },
      { dimension: 'Being', vector: being, note: `Situated at ${intersection.orderedKey} · Mesh Gate ${authoritative.meshNode.gate}` },
      { dimension: 'Design', vector: designed, note: 'Structural L1 normalization preserved' },
      { dimension: 'Space', vector: spaced, note: `PhaseSpaceEngine (${authoritative.stageCount} stages, ${authoritative.transformClaimStatus})` },
    ],
    finalVector: spaced,
    intersectionKey: intersection.orderedKey,
  };
}

export class NestedPhaseSpaceManager {
  private filePath: string;
  private spaces: Map<string, PhaseSpaceNode> = new Map();
  private activeSpaceId = 'sst-root';
  private seq = 0;

  constructor() {
    this.filePath = resolveConfinedPath(RUNTIME_ROOT, 'phase-spaces.json');
    this.load();
    if (this.spaces.size === 0) {
      this.bootstrapHierarchy();
    }
  }

  private bootstrapHierarchy(): void {
    const now = new Date().toISOString();
    const root: PhaseSpaceNode = {
      id: 'sst-root',
      name: 'AutoMind Linux Host Container',
      parentSpaceId: null,
      childSpaceIds: ['sst-os', 'sst-bodygraph', 'sst-notebook', 'sst-resonance-net', 'sst-self-builder', 'sst-indiverse'],
      enclosingContext: {
        outerDimension: 'Movement',
        innerDimension: 'Design',
        orderedIntersectionKey: '(Movement,Design)@d=3',
        creisselsAnchorSlot: 5, // G Center (+5 pass-through anchor)
        ownerIdentity: 'automind-host',
        preservedInvariants: ['zero-llm-native', '384mb-ceiling', 'strict-5-base', 'crt-z10-bijection'],
      },
      currentPosition: {
        stage: 'Movement',
        tick: 1,
        coordinateKey: 'sst://root/d0-movement/z10:+5',
        vector5d: [0.32, 0.2, 0.18, 0.16, 0.14],
      },
      residentAppId: null,
      status: 'active',
      transitions: [
        {
          seq: ++this.seq,
          timestamp: now,
          kind: 'enter',
          fromCoordinates: 'boot:0',
          toCoordinates: 'sst://root/d0-movement/z10:+5',
          summary: 'Initialized root Semantic SpaceTime phase space',
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    const children: Array<{
      id: string;
      name: string;
      outer: number;
      inner: number;
      slot: number;
      app: string | null;
      stage: BlackBookDimension;
    }> = [
      { id: 'sst-os', name: 'OS View (Resonance / Smart Computer)', outer: 0, inner: 4, slot: 5, app: 'res-os-shell', stage: 'Space' },
      { id: 'sst-bodygraph', name: 'BodyGraph View (Gaming Computer)', outer: 2, inner: 0, slot: 0, app: 'res-bodygraph-bench', stage: 'Being' },
      { id: 'sst-notebook', name: 'Notebook View (Science Lab)', outer: 1, inner: 3, slot: -4, app: 'res-notebook-core', stage: 'Evolution' },
      { id: 'sst-resonance-net', name: 'Resonance Network (Resident Social Program)', outer: 4, inner: 0, slot: 5, app: 'res-resonance-network', stage: 'Space' },
      { id: 'sst-self-builder', name: 'Symbolic Self-Builder Workbench', outer: 3, inner: 2, slot: 0, app: 'res-self-builder', stage: 'Design' },
      { id: 'sst-indiverse', name: 'YOU-N-I-VERSE Indiverse Sandbox', outer: 0, inner: 1, slot: 5, app: 'res-indiverse-portal', stage: 'Movement' },
    ];

    this.spaces.set(root.id, root);

    for (const c of children) {
      const inter = buildOrderedIntersection(c.outer, c.inner);
      const composed = composeFiveStagePhaseTransform({
        initialVector: root.currentPosition.vector5d,
        tick: c.slot + 10,
        outerDim: c.outer,
        innerDim: c.inner,
      });
      const node: PhaseSpaceNode = {
        id: c.id,
        name: c.name,
        parentSpaceId: 'sst-root',
        childSpaceIds: [],
        enclosingContext: {
          outerDimension: BLACK_BOOK_DIMENSIONS[c.outer].name,
          innerDimension: BLACK_BOOK_DIMENSIONS[c.inner].name,
          orderedIntersectionKey: inter.orderedKey,
          creisselsAnchorSlot: c.slot,
          ownerIdentity: `enclosing:sst-root->${c.id}`,
          preservedInvariants: [...root.enclosingContext.preservedInvariants, `parent:${root.id}`],
        },
        currentPosition: {
          stage: c.stage,
          tick: 1,
          coordinateKey: `sst://root/${c.id}/${inter.orderedKey}`,
          vector5d: composed.finalVector,
        },
        residentAppId: c.app,
        status: 'active',
        transitions: [
          {
            seq: ++this.seq,
            timestamp: now,
            kind: 'enter',
            fromCoordinates: root.currentPosition.coordinateKey,
            toCoordinates: `sst://root/${c.id}/${inter.orderedKey}`,
            summary: `Nested inside sst-root preserving enclosing invariants & identity`,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };
      this.spaces.set(node.id, node);
    }

    this.save();
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as {
        activeSpaceId?: string;
        seq?: number;
        spaces?: PhaseSpaceNode[];
      };
      if (Array.isArray(parsed.spaces)) {
        for (const s of parsed.spaces) {
          this.spaces.set(s.id, s);
        }
      }
      if (parsed.activeSpaceId && this.spaces.has(parsed.activeSpaceId)) {
        this.activeSpaceId = parsed.activeSpaceId;
      }
      this.seq = parsed.seq ?? 10;
    } catch {
      // Fallback rebuild
    }
  }

  private save(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    atomicWriteFile(
      this.filePath,
      JSON.stringify(
        {
          activeSpaceId: this.activeSpaceId,
          seq: this.seq,
          spaces: Array.from(this.spaces.values()),
        },
        null,
        2
      )
    );
  }

  listPhaseSpaces(): {
    activeSpaceId: string;
    spaces: PhaseSpaceNode[];
    canonAudit: ReturnType<typeof getGasAuthorityCanonAudit>;
    epistemicNote: string;
  } {
    return {
      activeSpaceId: this.activeSpaceId,
      spaces: Array.from(this.spaces.values()),
      canonAudit: getGasAuthorityCanonAudit(),
      epistemicNote:
        'Nested phase spaces combine authoritative CanonRegistry/PhaseSpaceEngine/StateSpace from Generative-address-system with clearly labeled experimental 5D donor transforms; source statements are distinguished from project hypotheses.',
    };
  }

  enterNestedPhaseSpace(params: {
    spaceId: string;
    ownerIdentity?: string;
    stepNote?: string;
  }): {
    ok: boolean;
    space: PhaseSpaceNode;
    parentContextPreserved: boolean;
    lineageChain: string[];
  } {
    let space = this.spaces.get(params.spaceId);
    if (!space) {
      // Create nested sub-phase space dynamically anchored inside current active space
      const parent = this.spaces.get(this.activeSpaceId) ?? this.spaces.get('sst-root')!;
      const inter = buildOrderedIntersection(0, (this.spaces.size + 1) % 5);
      const now = new Date().toISOString();
      space = {
        id: params.spaceId,
        name: `Nested Space (${params.spaceId})`,
        parentSpaceId: parent.id,
        childSpaceIds: [],
        enclosingContext: {
          outerDimension: parent.enclosingContext.outerDimension,
          innerDimension: inter.innerDimension,
          orderedIntersectionKey: inter.orderedKey,
          creisselsAnchorSlot: parent.enclosingContext.creisselsAnchorSlot,
          ownerIdentity: params.ownerIdentity ?? parent.enclosingContext.ownerIdentity,
          preservedInvariants: [...parent.enclosingContext.preservedInvariants, `parent:${parent.id}`],
        },
        currentPosition: {
          stage: 'Movement',
          tick: 1,
          coordinateKey: `${parent.currentPosition.coordinateKey}/${params.spaceId}`,
          vector5d: [...parent.currentPosition.vector5d] as [number, number, number, number, number],
        },
        residentAppId: null,
        status: 'active',
        transitions: [],
        createdAt: now,
        updatedAt: now,
      };
      if (!parent.childSpaceIds.includes(space.id)) {
        parent.childSpaceIds.push(space.id);
      }
      this.spaces.set(space.id, space);
    }

    const parent = space.parentSpaceId ? this.spaces.get(space.parentSpaceId) : null;
    const prevKey = space.currentPosition.coordinateKey;
    const nextTick = space.currentPosition.tick + 1;
    const composed = composeFiveStagePhaseTransform({
      initialVector: space.currentPosition.vector5d,
      tick: nextTick,
      outerDim: BLACK_BOOK_DIMENSIONS.findIndex((d) => d.name === space.enclosingContext.outerDimension),
      innerDim: BLACK_BOOK_DIMENSIONS.findIndex((d) => d.name === space.enclosingContext.innerDimension),
    });

    if (params.ownerIdentity) {
      space.enclosingContext.ownerIdentity = params.ownerIdentity;
    }
    const nextKey = `${space.id}@t${nextTick}#${sha256Short(composed.finalVector.join(','), 6)}`;
    space.currentPosition = {
      stage: BLACK_BOOK_DIMENSIONS[nextTick % 5].name,
      tick: nextTick,
      coordinateKey: nextKey,
      vector5d: composed.finalVector,
    };
    space.status = 'active';
    space.updatedAt = new Date().toISOString();
    space.transitions.push({
      seq: ++this.seq,
      timestamp: space.updatedAt,
      kind: 'step',
      fromCoordinates: prevKey,
      toCoordinates: nextKey,
      summary: params.stepNote ?? `Phase step preserving enclosing context (${space.parentSpaceId ?? 'root'})`,
    });
    if (space.transitions.length > 40) {
      space.transitions = space.transitions.slice(-40);
    }

    this.activeSpaceId = space.id;
    this.save();

    const lineageChain: string[] = [];
    let cursor: PhaseSpaceNode | undefined = space;
    while (cursor) {
      lineageChain.unshift(cursor.id);
      cursor = cursor.parentSpaceId ? this.spaces.get(cursor.parentSpaceId) : undefined;
    }

    return {
      ok: true,
      space,
      parentContextPreserved: !parent || space.enclosingContext.preservedInvariants.includes(`parent:${parent.id}`),
      lineageChain,
    };
  }

  /**
   * Preserves an application's exact working state and positional coordinate inside its
   * nested phase space (within the enclosing state space) so when a user returns to resonance
   * they reconstruct at the exact place and moment they left off.
   */
  saveAppBookmark(params: {
    spaceId: string;
    appId: string;
    userId: string;
    reason: string;
    gasKey?: string | null;
    workingState: Record<string, unknown>;
  }): PhaseSpaceAppBookmark {
    let space = this.spaces.get(params.spaceId);
    if (!space) {
      space = this.enterNestedPhaseSpace({
        spaceId: params.spaceId,
        ownerIdentity: params.userId,
        stepNote: `Created nested phase space for ${params.appId} bookmark`,
      }).space;
    }
    const now = new Date().toISOString();
    const bookmark: PhaseSpaceAppBookmark = {
      appId: params.appId,
      userId: params.userId,
      phaseSpaceId: space.id,
      coordinateKey: space.currentPosition.coordinateKey,
      gasKey: params.gasKey ?? null,
      savedAt: now,
      reason: params.reason,
      workingState: params.workingState,
    };
    if (!space.appBookmarks) space.appBookmarks = {};
    space.appBookmarks[`${params.userId}::${params.appId}`] = bookmark;
    space.status = 'unloaded-checkpointed';
    space.updatedAt = now;
    space.transitions.push({
      seq: ++this.seq,
      timestamp: now,
      kind: 'unload',
      fromCoordinates: space.currentPosition.coordinateKey,
      toCoordinates: space.currentPosition.coordinateKey,
      summary: `Bookmarked ${params.appId} state inside ${space.id}: ${params.reason}`,
    });
    if (space.transitions.length > 40) {
      space.transitions = space.transitions.slice(-40);
    }
    this.save();
    return bookmark;
  }

  getAppBookmark(spaceId: string, appId: string, userId: string): PhaseSpaceAppBookmark | null {
    const space = this.spaces.get(spaceId);
    if (!space?.appBookmarks) return null;
    return space.appBookmarks[`${userId}::${appId}`] ?? null;
  }
}
