import fs from 'node:fs';
import type {
  BantuExtension,
  ConstituentIdentity,
  ConstituentNode,
  Hyperedge,
  HyperedgeKind,
  RelationalCapability,
  RuntimeEventRecord,
  SemanticSpaceLocus,
  SymbolicRule,
} from '../../src/types/runtime.ts';
import {
  analyzeMorphology,
  buildOntologicalAddress,
  inferNounClassFromKind,
  parseOntologicalAddress,
  scoreMorphologicalAffinity,
} from './morphology.ts';
import {
  HYPERGRAPH_FILE,
  atomicWriteFile,
  ensureRuntimeDirectories,
  sha256Short,
} from './storage.ts';

export interface UnresolvedGoalRecord {
  id: string;
  objective: string;
  missingConstraints: string[];
  evidenceInvestigated: string[];
  createdAt: string;
}

export interface HypergraphState {
  epoch: number;
  evolutionCyclesCompleted: number;
  nodes: Record<string, ConstituentNode>;
  addressIndex: Record<string, string>;
  edges: Record<string, Hyperedge>;
  rules: Record<string, SymbolicRule>;
  events: RuntimeEventRecord[];
  unresolvedGoals: UnresolvedGoalRecord[];
}

const DEFAULT_STATE: HypergraphState = {
  epoch: 1,
  evolutionCyclesCompleted: 0,
  nodes: {},
  addressIndex: {},
  edges: {},
  rules: {},
  events: [],
  unresolvedGoals: [],
};

export class HypergraphStore {
  private state: HypergraphState;

  constructor() {
    ensureRuntimeDirectories();
    this.state = this.load();
  }

  private load(): HypergraphState {
    if (!fs.existsSync(HYPERGRAPH_FILE)) {
      const initial: HypergraphState = structuredClone(DEFAULT_STATE);
      atomicWriteFile(HYPERGRAPH_FILE, JSON.stringify(initial, null, 2));
      return initial;
    }
    try {
      const raw = fs.readFileSync(HYPERGRAPH_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<HypergraphState>;
      return {
        epoch: parsed.epoch ?? 1,
        evolutionCyclesCompleted: parsed.evolutionCyclesCompleted ?? 0,
        nodes: parsed.nodes ?? {},
        addressIndex: parsed.addressIndex ?? {},
        edges: parsed.edges ?? {},
        rules: parsed.rules ?? {},
        events: parsed.events ?? [],
        unresolvedGoals: parsed.unresolvedGoals ?? [],
      };
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  persist(): void {
    atomicWriteFile(HYPERGRAPH_FILE, JSON.stringify(this.state, null, 2));
  }

  getEpoch(): number {
    return this.state.epoch;
  }

  incrementEpoch(): number {
    this.state.epoch += 1;
    this.persist();
    return this.state.epoch;
  }

  incrementEvolutionCycle(): number {
    this.state.evolutionCyclesCompleted += 1;
    this.state.epoch += 1;
    this.persist();
    return this.state.evolutionCyclesCompleted;
  }

  getEvolutionCyclesCompleted(): number {
    return this.state.evolutionCyclesCompleted;
  }

  listNodes(): ConstituentNode[] {
    return Object.values(this.state.nodes);
  }

  listEdges(): Hyperedge[] {
    return Object.values(this.state.edges);
  }

  listRules(): SymbolicRule[] {
    return Object.values(this.state.rules);
  }

  listEvents(limit = 80): RuntimeEventRecord[] {
    return this.state.events.slice(-limit).reverse();
  }

  listUnresolvedGoals(): UnresolvedGoalRecord[] {
    return this.state.unresolvedGoals;
  }

  addUnresolvedGoal(goal: UnresolvedGoalRecord): void {
    const exists = this.state.unresolvedGoals.find((g) => g.objective === goal.objective);
    if (!exists) {
      this.state.unresolvedGoals.push(goal);
      this.persist();
    }
  }

  resolveGoalByObjective(objective: string): void {
    this.state.unresolvedGoals = this.state.unresolvedGoals.filter((g) => g.objective !== objective);
    this.persist();
  }

  recordEvent(event: Omit<RuntimeEventRecord, 'id' | 'timestamp'>): RuntimeEventRecord {
    const entry: RuntimeEventRecord = {
      ...event,
      id: `evt-${sha256Short(`${event.kind}:${event.summary}:${Date.now()}:${Math.random()}`)}`,
      timestamp: new Date().toISOString(),
    };
    this.state.events.push(entry);
    if (this.state.events.length > 250) {
      this.state.events = this.state.events.slice(-250);
    }
    this.persist();
    return entry;
  }

  registerConstituent(params: {
    name: string;
    identity: ConstituentIdentity;
    locus?: SemanticSpaceLocus;
    extensions?: BantuExtension[];
    parentAddresses?: string[];
    codePath?: string;
    mountSlug?: string;
    mounted?: boolean;
    executable?: boolean;
    status?: ConstituentNode['status'];
    properties?: Record<string, unknown>;
  }): ConstituentNode {
    const nounClass = inferNounClassFromKind(
      params.identity.intrinsicKind,
      (params.parentAddresses?.length ?? 0) > 1
    );
    const morphology = analyzeMorphology(params.name, nounClass, params.extensions);
    const locus: SemanticSpaceLocus =
      params.locus ??
      (params.mounted ? 'pa-mount' : params.identity.intrinsicKind === 'rule' ? 'bu-law' : 'ki-bench');

    const address = buildOntologicalAddress({
      locus,
      morphology,
      epoch: this.state.epoch,
      lineageSeed: `${params.identity.rootSignature}:${(params.parentAddresses ?? []).join(',')}`,
    });

    const existingId = this.state.addressIndex[address];
    const now = new Date().toISOString();

    if (existingId && this.state.nodes[existingId]) {
      const existing = this.state.nodes[existingId];
      existing.version += 1;
      existing.updatedAt = now;
      existing.codePath = params.codePath ?? existing.codePath;
      existing.mountSlug = params.mountSlug ?? existing.mountSlug;
      existing.mounted = params.mounted ?? existing.mounted;
      existing.executable = params.executable ?? existing.executable;
      existing.status = params.status ?? existing.status;
      existing.properties = { ...existing.properties, ...(params.properties ?? {}) };
      this.persist();
      return existing;
    }

    const id = `node-${sha256Short(address, 10)}`;
    const node: ConstituentNode = {
      id,
      ontologicalAddress: address,
      name: params.name,
      morphology,
      locus,
      identity: params.identity,
      relationalCapabilities: [],
      version: 1,
      epoch: this.state.epoch,
      lineageHash: sha256Short(address, 8),
      parentAddresses: params.parentAddresses ?? [],
      codePath: params.codePath,
      mountSlug: params.mountSlug,
      mounted: Boolean(params.mounted),
      executable: Boolean(params.executable),
      status: params.status ?? (params.mounted ? 'mounted' : 'active'),
      properties: params.properties ?? {},
      invocationCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    this.state.nodes[id] = node;
    this.state.addressIndex[address] = id;
    this.persist();
    return node;
  }

  updateNode(address: string, patch: Partial<ConstituentNode>): ConstituentNode | null {
    const node = this.resolveAddress(address);
    if (!node) return null;
    Object.assign(node, patch, { updatedAt: new Date().toISOString() });
    this.persist();
    return node;
  }

  incrementInvocation(address: string): void {
    const node = this.resolveAddress(address);
    if (!node) return;
    node.invocationCount += 1;
    node.updatedAt = new Date().toISOString();
    this.persist();
  }

  registerHyperedge(params: {
    name: string;
    kind: HyperedgeKind;
    extension: BantuExtension;
    roles: Record<string, string[]>;
    weight?: number;
    provenance: string;
  }): Hyperedge {
    const participantAddresses = Array.from(
      new Set(Object.values(params.roles).flat().filter(Boolean))
    );
    const morphology = analyzeMorphology(params.name, 'mi-4', [params.extension]);
    const address = buildOntologicalAddress({
      locus: 'ku-flow',
      morphology,
      epoch: this.state.epoch,
      lineageSeed: `${params.kind}:${participantAddresses.join('|')}`,
    });

    const id = `edge-${sha256Short(`${address}:${params.provenance}`, 10)}`;
    const edge: Hyperedge = {
      id,
      ontologicalAddress: address,
      kind: params.kind,
      extension: params.extension,
      roles: params.roles,
      participantAddresses,
      weight: params.weight ?? 1.0,
      provenance: params.provenance,
      createdAt: new Date().toISOString(),
    };

    this.state.edges[id] = edge;
    this.propagateRelationalCapabilities(edge);
    this.persist();
    return edge;
  }

  private propagateRelationalCapabilities(edge: Hyperedge): void {
    const capabilityByKind: Record<HyperedgeKind, string> = {
      composition: 'composable-ensemble-member',
      dependency: 'dependency-provider',
      transformation: 'pipeline-transformer',
      causal: 'causal-trigger',
      'event-subscription': 'event-reactive-subscriber',
      'rule-governance': 'rule-governed-operator',
      lineage: 'lineage-ancestor',
      'repair-recovery': 'recovery-verified',
    };

    for (const [role, addresses] of Object.entries(edge.roles)) {
      for (const addr of addresses) {
        const node = this.resolveAddress(addr);
        if (!node) continue;
        const capName = `${capabilityByKind[edge.kind]}:${role}`;
        const already = node.relationalCapabilities.some(
          (rc) => rc.acquiredViaEdgeId === edge.id && rc.capability === capName
        );
        if (!already) {
          const cap: RelationalCapability = {
            capability: capName,
            acquiredViaEdgeId: edge.id,
            sourceAddress: edge.ontologicalAddress,
            extension: edge.extension,
            contextLocus: 'ku-flow',
          };
          node.relationalCapabilities.push(cap);
        }
      }
    }
  }

  resolveAddress(addressOrPartial: string): ConstituentNode | null {
    const trimmed = addressOrPartial.trim();
    const directId = this.state.addressIndex[trimmed];
    if (directId && this.state.nodes[directId]) {
      return this.state.nodes[directId];
    }

    // Semantic / morphological resolution if exact hash not matched
    const parsed = parseOntologicalAddress(trimmed);
    const nodes = this.listNodes();
    if (parsed) {
      const exactStem = nodes.find(
        (n) =>
          n.locus === parsed.locus &&
          n.morphology.classPrefix === parsed.classPrefix &&
          n.morphology.root === parsed.root
      );
      if (exactStem) return exactStem;
    }

    // Fallback: semantic token query against root & mounted slug
    const tokens = trimmed
      .replace(/^sst:\/\//, '')
      .split(/[/:.@\s-]+/)
      .filter(Boolean);
    let best: ConstituentNode | null = null;
    let bestScore = 0;
    for (const node of nodes) {
      let score = scoreMorphologicalAffinity(node.morphology, tokens);
      if (node.mounted) score += 2;
      if (node.mountSlug && tokens.includes(node.mountSlug)) score += 8;
      if (score > bestScore) {
        bestScore = score;
        best = node;
      }
    }
    return bestScore >= 4 ? best : null;
  }

  discoverCapabilities(queryTokens: string[], onlyExecutable = false): ConstituentNode[] {
    return this.listNodes()
      .filter((n) => !onlyExecutable || n.executable || n.mounted)
      .map((node) => {
        let score = scoreMorphologicalAffinity(node.morphology, queryTokens);
        for (const cap of node.relationalCapabilities) {
          for (const t of queryTokens) {
            if (cap.capability.includes(t.toLowerCase())) score += 2;
          }
        }
        const desc = JSON.stringify(node.properties).toLowerCase();
        for (const t of queryTokens) {
          if (desc.includes(t.toLowerCase())) score += 1.5;
        }
        return { node, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.node);
  }

  findSemanticRoutePath(sourceAddress: string, targetAddress: string): string[] {
    if (sourceAddress === targetAddress) return [sourceAddress];
    const visited = new Set<string>([sourceAddress]);
    const queue: Array<{ addr: string; path: string[] }> = [
      { addr: sourceAddress, path: [sourceAddress] },
    ];
    const edges = this.listEdges();

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const edge of edges) {
        if (!edge.participantAddresses.includes(current.addr)) continue;
        for (const neighbor of edge.participantAddresses) {
          if (visited.has(neighbor)) continue;
          const nextPath = [...current.path, neighbor];
          if (neighbor === targetAddress) return nextPath;
          visited.add(neighbor);
          queue.push({ addr: neighbor, path: nextPath });
        }
      }
    }
    return [];
  }

  upsertRule(rule: SymbolicRule): SymbolicRule {
    this.state.rules[rule.id] = rule;
    this.persist();
    return rule;
  }
}
