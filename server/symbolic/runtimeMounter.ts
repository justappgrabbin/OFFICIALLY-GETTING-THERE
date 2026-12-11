import fs from 'node:fs';
import path from 'node:path';
import type { MountedServiceInfo } from '../../src/types/runtime.ts';
import {
  analyzeConstituentMorphology,
  checkMorphologicalCompositionCompatibility,
} from './creissels.ts';
import { resolveComputationalGasAddress } from './generativeAddress.ts';
import type { HypergraphStore } from './hypergraph.ts';
import { runIsolatedModuleExecution } from './sandbox.ts';
import type { SelfLogicManager } from './selfEditor.ts';
import {
  SERVICES_DIR,
  atomicWriteFile,
  resolveConfinedPath,
  sanitizeSlug,
} from './storage.ts';

export interface AssembledResidentHookPayload {
  residentId: string;
  name: string;
  slug: string;
  ontologicalAddress: string;
  gasCanonicalKey: string | null;
  modulePath: string;
  exportName: string;
  orderedValencyFormula: string;
}

interface ServiceDescriptor {
  slug: string;
  name: string;
  ontologicalAddress: string;
  modulePath: string;
  exportName: string;
  description: string;
  constituentDependencies: string[];
  lastInvokedAt?: string;
}

export class RuntimeMounter {
  private hypergraph: HypergraphStore;
  private selfLogic: SelfLogicManager;
  private onCompositeRegistered?: (payload: AssembledResidentHookPayload) => void;

  constructor(
    hypergraph: HypergraphStore,
    selfLogic: SelfLogicManager,
    onCompositeRegistered?: (payload: AssembledResidentHookPayload) => void
  ) {
    this.hypergraph = hypergraph;
    this.selfLogic = selfLogic;
    this.onCompositeRegistered = onCompositeRegistered;
  }

  private loadDescriptors(): ServiceDescriptor[] {
    if (!fs.existsSync(SERVICES_DIR)) return [];
    const files = fs.readdirSync(SERVICES_DIR).filter((f) => f.endsWith('.service.json'));
    const list: ServiceDescriptor[] = [];
    for (const file of files) {
      try {
        const raw = fs.readFileSync(path.resolve(SERVICES_DIR, file), 'utf8');
        list.push(JSON.parse(raw) as ServiceDescriptor);
      } catch {
        // Ignore malformed descriptor
      }
    }
    return list;
  }

  listMountedServices(): MountedServiceInfo[] {
    return this.loadDescriptors().map((desc) => {
      const node = this.hypergraph.resolveAddress(desc.ontologicalAddress);
      return {
        slug: desc.slug,
        name: desc.name,
        ontologicalAddress: desc.ontologicalAddress,
        endpointPath: `/api/mounted/${desc.slug}`,
        methods: ['GET', 'POST'],
        description: desc.description,
        constituentDependencies: desc.constituentDependencies ?? [],
        invocationCount: node?.invocationCount ?? 0,
        lastInvokedAt: desc.lastInvokedAt,
        codePath: desc.modulePath,
      };
    });
  }

  mountCompiledService(params: {
    slug: string;
    name: string;
    description: string;
    ontologicalAddress: string;
    modulePath: string;
    exportName: string;
    constituentDependencies: string[];
  }): { slug: string; endpoint: string; descriptorPath: string } {
    const safeSlug = sanitizeSlug(params.slug);
    const descriptorPath = resolveConfinedPath(SERVICES_DIR, `${safeSlug}.service.json`);
    const desc: ServiceDescriptor = {
      slug: safeSlug,
      name: params.name,
      ontologicalAddress: params.ontologicalAddress,
      modulePath: params.modulePath,
      exportName: params.exportName,
      description: params.description,
      constituentDependencies: params.constituentDependencies,
      lastInvokedAt: new Date().toISOString(),
    };
    atomicWriteFile(descriptorPath, JSON.stringify(desc, null, 2));
    return {
      slug: safeSlug,
      endpoint: `/api/mounted/${safeSlug}`,
      descriptorPath,
    };
  }

  async invokeMountedService(
    slug: string,
    payload: unknown
  ): Promise<{
    ok: boolean;
    status: number;
    service?: MountedServiceInfo;
    output?: unknown;
    triggeredSubscribers?: Array<{ address: string; output: unknown }>;
    error?: string;
    durationMs: number;
  }> {
    const start = Date.now();
    const safeSlug = sanitizeSlug(slug);
    const descriptorPath = resolveConfinedPath(SERVICES_DIR, `${safeSlug}.service.json`);
    if (!fs.existsSync(descriptorPath)) {
      return {
        ok: false,
        status: 404,
        error: `Mounted service '${safeSlug}' not found`,
        durationMs: Date.now() - start,
      };
    }

    const desc = JSON.parse(fs.readFileSync(descriptorPath, 'utf8')) as ServiceDescriptor;
    if (!fs.existsSync(desc.modulePath)) {
      return {
        ok: false,
        status: 500,
        error: `Compiled module missing on disk: ${desc.modulePath}`,
        durationMs: Date.now() - start,
      };
    }

    // Apply live learned symbolic rules if input is a plain record
    let preparedPayload = payload;
    if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
      try {
        const learnedMod = await this.selfLogic.loadLiveModule<{
          applyLearnedRules: (rec: Record<string, unknown>) => Record<string, unknown>;
        }>('learned-rules.mjs');
        preparedPayload = learnedMod.applyLearnedRules(payload as Record<string, unknown>);
      } catch {
        preparedPayload = payload;
      }
    }

    const execRes = await runIsolatedModuleExecution({
      moduleFilePath: desc.modulePath,
      exportName: desc.exportName,
      args: [preparedPayload],
    });

    if (!execRes.ok) {
      return {
        ok: false,
        status: 500,
        error: execRes.error ?? 'Service execution failed',
        durationMs: Date.now() - start,
      };
    }

    desc.lastInvokedAt = new Date().toISOString();
    atomicWriteFile(descriptorPath, JSON.stringify(desc, null, 2));
    this.hypergraph.incrementInvocation(desc.ontologicalAddress);

    // Event-driven execution: fire any subscribed constituents via hypergraph event-subscription edges
    const triggeredSubscribers: Array<{ address: string; output: unknown }> = [];
    const subEdges = this.hypergraph
      .listEdges()
      .filter(
        (e) =>
          e.kind === 'event-subscription' &&
          (e.roles.publisher ?? []).includes(desc.ontologicalAddress)
      );

    for (const edge of subEdges) {
      for (const subAddr of edge.roles.subscriber ?? []) {
        const subNode = this.hypergraph.resolveAddress(subAddr);
        if (subNode?.codePath && fs.existsSync(subNode.codePath)) {
          const subExport =
            typeof subNode.properties.exportName === 'string'
              ? subNode.properties.exportName
              : 'execute';
          const subRes = await runIsolatedModuleExecution({
            moduleFilePath: subNode.codePath,
            exportName: subExport,
            args: [execRes.result],
          });
          if (subRes.ok) {
            this.hypergraph.incrementInvocation(subAddr);
            triggeredSubscribers.push({ address: subAddr, output: subRes.result });
          }
        }
      }
    }

    const services = this.listMountedServices();
    const info = services.find((s) => s.slug === desc.slug);
    return {
      ok: true,
      status: 200,
      service: info,
      output: execRes.result,
      triggeredSubscribers,
      durationMs: Date.now() - start,
    };
  }

  async assembleCompositeService(params: {
    name: string;
    constituentAddresses: string[];
    description?: string;
  }): Promise<{
    ok: boolean;
    service?: MountedServiceInfo;
    ontologicalAddress?: string;
    error?: string;
    rejectedIncompatible?: boolean;
  }> {
    const slug = sanitizeSlug(params.name);
    const inspectedNodes = params.constituentAddresses.map((addr) => ({
      requestedAddress: addr,
      node: this.hypergraph.resolveAddress(addr),
    }));

    const missingOrUnresolved = inspectedNodes.filter(
      (item) =>
        !item.node ||
        item.node.status === 'unresolved' ||
        item.node.status === 'failed' ||
        !item.node.executable ||
        !item.node.codePath ||
        !fs.existsSync(item.node.codePath)
    );

    if (missingOrUnresolved.length > 0) {
      const reasons = missingOrUnresolved.map((item) => {
        if (!item.node) return `${item.requestedAddress}: unknown constituent`;
        return `${item.node.name} (${item.node.status}, ${item.node.identity.baseTypeSignature.input} -> ${item.node.identity.baseTypeSignature.output}): not executable/compatible for typed composition`;
      });
      this.hypergraph.recordEvent({
        cyclePhase: 'Assemble',
        kind: 'mount',
        summary: `Rejected incompatible composition '${slug}': ${reasons.join('; ')}`,
        addresses: params.constituentAddresses,
        success: false,
      });
      return {
        ok: false,
        rejectedIncompatible: true,
        error: `Typed composition rejected without corrupting runtime state: ${reasons.join('; ')}`,
      };
    }

    const resolvedNodes = inspectedNodes
      .map((i) => i.node)
      .filter((n): n is NonNullable<typeof n> => Boolean(n && n.codePath && fs.existsSync(n.codePath)));

    if (resolvedNodes.length === 0) {
      return { ok: false, error: 'No executable constituent modules resolved for assembly' };
    }

    // Native Creissels morphological concordance & order-dependent valency check
    const morphProfiles = resolvedNodes.map((n) =>
      analyzeConstituentMorphology({
        name: n.name,
        exports: typeof n.properties.exportName === 'string' ? [n.properties.exportName] : ['execute'],
        dependencies: n.parentAddresses,
        extensions: n.morphology?.extensions ?? [],
        status: n.status,
        nounClass: n.morphology?.nounClass,
      })
    );
    const morphCompat = checkMorphologicalCompositionCompatibility(morphProfiles);
    if (!morphCompat.compatible) {
      return {
        ok: false,
        rejectedIncompatible: true,
        error: `Creissels morphological concordance rejected composition: ${morphCompat.diagnostics.join(' | ')}`,
      };
    }

    // Check pairwise Bantu/IO boundary compatibility
    for (let i = 0; i < resolvedNodes.length - 1; i++) {
      const prev = resolvedNodes[i];
      const next = resolvedNodes[i + 1];
      const prevOut = prev.identity.baseTypeSignature.output.toLowerCase();
      const nextIn = next.identity.baseTypeSignature.input.toLowerCase();
      if (
        (prevOut.includes('unresolved') || prevOut.includes('opaque')) &&
        !nextIn.includes('opaque')
      ) {
        return {
          ok: false,
          rejectedIncompatible: true,
          error: `Morphological/type mismatch between '${prev.name}' (output=${prevOut}) and '${next.name}' (input=${nextIn})`,
        };
      }
    }

    const compositeFile = resolveConfinedPath(SERVICES_DIR, `${slug}.composite.mjs`);
    const imports = resolvedNodes
      .map(
        (n, idx) =>
          `import * as step${idx} from ${JSON.stringify(path.resolve(n.codePath!))};`
      )
      .join('\n');

    const pipelineSteps = resolvedNodes
      .map((n, idx) => {
        const exportName =
          typeof n.properties.exportName === 'string' ? n.properties.exportName : 'execute';
        return `  const fn${idx} = step${idx}[${JSON.stringify(exportName)}] || step${idx}.default;
  const out${idx} = typeof fn${idx} === 'function' ? await fn${idx}(current) : current;
  trace.push({ constituent: ${JSON.stringify(n.ontologicalAddress)}, output: out${idx} });
  current = out${idx} && typeof out${idx} === 'object' ? { ...current, ...out${idx} } : out${idx};`;
      })
      .join('\n');

    const compositeCode = `// Autonomously assembled composite microservice
${imports}

export async function executeComposite(input) {
  let current = input ?? {};
  const trace = [];
${pipelineSteps}
  return {
    compositeService: ${JSON.stringify(slug)},
    stagesExecuted: ${resolvedNodes.length},
    trace,
    finalResult: current,
  };
}
`;
    atomicWriteFile(compositeFile, compositeCode);

    // Smoke-test the assembled composite service in an isolated subprocess
    const smoke = await runIsolatedModuleExecution({
      moduleFilePath: compositeFile,
      exportName: 'executeComposite',
      args: [{ sample: true, value: 25, amount_cents: 4200, items: [{ value: 10 }, { value: 40 }] }],
    });

    if (!smoke.ok) {
      return { ok: false, error: `Composite assembly verification failed: ${smoke.error}` };
    }

    const gasEnvelope = resolveComputationalGasAddress({
      name: slug,
      content: compositeCode,
      executionEvidence: {
        ok: smoke.ok,
        path: compositeFile,
        kind: 'composite-esm',
        runtimeAdapter: 'automind-isolated-node',
        returnValue: smoke.result,
        originalArtifactExecuted: true,
      },
    });

    const node = this.hypergraph.registerConstituent({
      name: slug,
      identity: {
        intrinsicKind: 'composite',
        rootSignature: `composite:${slug}`,
        baseTypeSignature: { input: 'Record<string, unknown>', output: 'CompositePipelineResult' },
      },
      locus: 'pa-mount',
      extensions: ['an', 'is', 'ik'],
      parentAddresses: resolvedNodes.map((n) => n.ontologicalAddress),
      codePath: compositeFile,
      mountSlug: slug,
      mounted: true,
      executable: true,
      status: 'mounted',
      properties: {
        orderedValencyFormula: morphCompat.orderedValencyFormula,
        nonCommutativeOrderLocked: morphCompat.reorderedWouldDiffer,
        gasExecutionKey: gasEnvelope.canonicalKey,
        gasAuthorityMode: gasEnvelope.authorityMode,
        gasGrammarSentence: gasEnvelope.grammar12SlotSentence,
        exportName: 'executeComposite',
        description: params.description ?? `Composite microservice assembling ${resolvedNodes.map((n) => n.name).join(' -> ')}`,
      },
    });

    this.hypergraph.registerHyperedge({
      name: `pipeline-${slug}`,
      kind: 'transformation',
      extension: 'an',
      roles: {
        sources: resolvedNodes.map((n) => n.ontologicalAddress),
        composite: [node.ontologicalAddress],
      },
      provenance: `RuntimeMounter:${slug}`,
    });

    if (resolvedNodes.length >= 2) {
      this.hypergraph.registerHyperedge({
        name: `subscribe-${slug}`,
        kind: 'event-subscription',
        extension: 'il',
        roles: {
          publisher: [resolvedNodes[0].ontologicalAddress],
          subscriber: [resolvedNodes[1].ontologicalAddress],
        },
        provenance: `RuntimeMounter:EventLink`,
      });
    }

    const descriptorPath = resolveConfinedPath(SERVICES_DIR, `${slug}.service.json`);
    atomicWriteFile(
      descriptorPath,
      JSON.stringify(
        {
          slug,
          name: params.name,
          ontologicalAddress: node.ontologicalAddress,
          modulePath: compositeFile,
          exportName: 'executeComposite',
          description:
            params.description ??
            `Assembled microservice (${resolvedNodes.map((n) => n.name).join(' -> ')})`,
          constituentDependencies: resolvedNodes.map((n) => n.ontologicalAddress),
        },
        null,
        2
      )
    );

    this.hypergraph.recordEvent({
      cyclePhase: 'Mount',
      kind: 'mount',
      summary: `Assembled & mounted composite microservice '${slug}' from ${resolvedNodes.length} constituents`,
      addresses: [node.ontologicalAddress, ...resolvedNodes.map((n) => n.ontologicalAddress)],
      success: true,
    });

    this.onCompositeRegistered?.({
      residentId: `res-assembled-${slug}`,
      name: params.name,
      slug,
      ontologicalAddress: node.ontologicalAddress,
      gasCanonicalKey: gasEnvelope.canonicalKey,
      modulePath: compositeFile,
      exportName: 'executeComposite',
      orderedValencyFormula: morphCompat.orderedValencyFormula,
    });

    const service = this.listMountedServices().find((s) => s.slug === slug);
    return { ok: true, service, ontologicalAddress: node.ontologicalAddress };
  }

  async semanticRoute(params: {
    target: string;
    payload: unknown;
    sourceAddress?: string;
  }): Promise<{
    ok: boolean;
    resolvedAddress?: string;
    routePath: string[];
    output?: unknown;
    triggeredSubscribers?: Array<{ address: string; output: unknown }>;
    error?: string;
  }> {
    const resolved = this.hypergraph.resolveAddress(params.target);
    if (!resolved) {
      return {
        ok: false,
        routePath: [],
        error: `Could not resolve semantic target or sst:// address '${params.target}'`,
      };
    }

    const routePath = params.sourceAddress
      ? this.hypergraph.findSemanticRoutePath(params.sourceAddress, resolved.ontologicalAddress)
      : [resolved.ontologicalAddress];

    if (resolved.mountSlug) {
      const invoked = await this.invokeMountedService(resolved.mountSlug, params.payload);
      this.hypergraph.recordEvent({
        cyclePhase: 'Execute',
        kind: 'route',
        summary: `Semantic route '${params.target}' -> ${resolved.ontologicalAddress} (${invoked.ok ? '200 OK' : 'ERR'})`,
        addresses: [resolved.ontologicalAddress],
        success: invoked.ok,
      });
      return {
        ok: invoked.ok,
        resolvedAddress: resolved.ontologicalAddress,
        routePath: routePath.length > 0 ? routePath : [resolved.ontologicalAddress],
        output: invoked.output,
        triggeredSubscribers: invoked.triggeredSubscribers,
        error: invoked.error,
      };
    }

    if (resolved.codePath && fs.existsSync(resolved.codePath)) {
      const exportName =
        typeof resolved.properties.exportName === 'string'
          ? resolved.properties.exportName
          : 'execute';
      const execRes = await runIsolatedModuleExecution({
        moduleFilePath: resolved.codePath,
        exportName,
        args: [params.payload],
      });
      if (execRes.ok) {
        this.hypergraph.incrementInvocation(resolved.ontologicalAddress);
      }
      return {
        ok: execRes.ok,
        resolvedAddress: resolved.ontologicalAddress,
        routePath: routePath.length > 0 ? routePath : [resolved.ontologicalAddress],
        output: execRes.result,
        error: execRes.error,
      };
    }

    return {
      ok: false,
      resolvedAddress: resolved.ontologicalAddress,
      routePath,
      error: `Resolved constituent ${resolved.ontologicalAddress} has no mounted or executable endpoint`,
    };
  }
}
