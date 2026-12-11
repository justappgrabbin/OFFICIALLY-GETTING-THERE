import fs from 'node:fs';
import type {
  ConstituentNode,
  ExecutionPlanRecord,
  PlanStepRecord,
} from '../../src/types/runtime.ts';
import type { HypergraphStore } from './hypergraph.ts';
import {
  analyzeMorphology,
  buildOntologicalAddress,
  inferExtensionsFromSemantics,
} from './morphology.ts';
import {
  compileTypeScriptModule,
  compileTypeScriptModuleSync,
  runIsolatedModuleExecution,
} from './sandbox.ts';
import type { SelfLogicManager } from './selfEditor.ts';
import {
  MODULES_DIR,
  SERVICES_DIR,
  atomicWriteFile,
  resolveConfinedPath,
  sanitizeSlug,
  sha256Short,
} from './storage.ts';

export interface SynthesisObjectiveRequest {
  objective: string;
  inputSample?: unknown;
  expectedKeys?: string[];
  simulateInitialFailure?: boolean;
  mountAsService?: boolean;
}

export class SymbolicSynthesizer {
  private hypergraph: HypergraphStore;
  private selfLogic: SelfLogicManager;
  private plans: ExecutionPlanRecord[] = [];
  private plansFile: string;

  constructor(hypergraph: HypergraphStore, selfLogic: SelfLogicManager) {
    this.hypergraph = hypergraph;
    this.selfLogic = selfLogic;
    this.plansFile = resolveConfinedPath(MODULES_DIR, '_plans.json');
    this.loadPlans();
    this.seedPrimitives();
  }

  private loadPlans(): void {
    if (fs.existsSync(this.plansFile)) {
      try {
        this.plans = JSON.parse(fs.readFileSync(this.plansFile, 'utf8')) as ExecutionPlanRecord[];
      } catch {
        this.plans = [];
      }
    }
  }

  private savePlans(): void {
    atomicWriteFile(this.plansFile, JSON.stringify(this.plans.slice(-60), null, 2));
  }

  listPlans(): ExecutionPlanRecord[] {
    return [...this.plans].reverse();
  }

  private seedPrimitives(): void {
    const primitives: Array<{
      name: string;
      input: string;
      output: string;
      code: string;
      exportName: string;
    }> = [
      {
        name: 'normalize-records',
        input: 'Record<string, unknown>[]',
        output: 'Record<string, unknown>[]',
        exportName: 'normalizeRecords',
        code: `export function normalizeRecords(records: Array<Record<string, unknown>>) {
  if (!Array.isArray(records)) return [];
  return records.map((row) => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row || {})) {
      const camel = k.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
      out[camel] = typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : v;
    }
    return out;
  });
}`,
      },
      {
        name: 'compute-numeric-stats',
        input: 'number[]',
        output: '{ count: number; sum: number; mean: number; min: number; max: number }',
        exportName: 'computeNumericStats',
        code: `export function computeNumericStats(values: number[]) {
  const nums = (Array.isArray(values) ? values : []).map(Number).filter(Number.isFinite);
  const count = nums.length;
  const sum = nums.reduce((a, b) => a + b, 0);
  const mean = count > 0 ? Number((sum / count).toFixed(4)) : 0;
  return { count, sum, mean, min: count > 0 ? Math.min(...nums) : 0, max: count > 0 ? Math.max(...nums) : 0 };
}`,
      },
      {
        name: 'validate-contract',
        input: '{ payload: Record<string, unknown>; requiredKeys: string[] }',
        output: '{ valid: boolean; missing: string[] }',
        exportName: 'validateContract',
        code: `export function validateContract(input: { payload: Record<string, unknown>; requiredKeys: string[] }) {
  const payload = input?.payload ?? {};
  const required = Array.isArray(input?.requiredKeys) ? input.requiredKeys : [];
  const missing = required.filter((k) => !(k in payload) || payload[k] === undefined || payload[k] === null);
  return { valid: missing.length === 0, missing };
}`,
      },
    ];

    for (const prim of primitives) {
      const slug = sanitizeSlug(prim.name);
      const tsPath = resolveConfinedPath(MODULES_DIR, `${slug}.ts`);
      const mjsPath = resolveConfinedPath(MODULES_DIR, `${slug}.mjs`);
      if (!fs.existsSync(tsPath)) {
        atomicWriteFile(tsPath, prim.code);
      }
      if (!fs.existsSync(mjsPath)) {
        const res = compileTypeScriptModuleSync(prim.code, 'ts');
        if (res.ok) atomicWriteFile(mjsPath, res.compiledJs);
      }
      this.hypergraph.registerConstituent({
        name: prim.name,
        identity: {
          intrinsicKind: 'primitive',
          rootSignature: `prim:${prim.name}`,
          baseTypeSignature: { input: prim.input, output: prim.output },
        },
        locus: 'ki-bench',
        extensions: inferExtensionsFromSemantics([prim.name]),
        codePath: mjsPath,
        executable: true,
        properties: { exportName: prim.exportName, tsPath },
      });
    }
  }

  async planAndConstruct(req: SynthesisObjectiveRequest): Promise<{
    plan: ExecutionPlanRecord;
    createdConstituent?: ConstituentNode;
    executionOutput?: unknown;
  }> {
    const steps: PlanStepRecord[] = [];
    const objective = req.objective.trim();
    const tokens = objective
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2);

    // Step 1: Resolve Objective
    const t0 = Date.now();
    const underdetermined =
      objective.length < 8 ||
      /^(do something|make app|build unknown|unspecified)$/i.test(objective);
    if (underdetermined) {
      const missing = [
        'Target input/output domain tokens missing',
        'No verifiable behavioral contract or sample payload specified',
      ];
      this.hypergraph.addUnresolvedGoal({
        id: `goal-${sha256Short(objective + Date.now(), 8)}`,
        objective,
        missingConstraints: missing,
        evidenceInvestigated: this.hypergraph.listNodes().slice(0, 4).map((n) => n.ontologicalAddress),
        createdAt: new Date().toISOString(),
      });
      steps.push({
        stepIndex: 1,
        phase: 'resolve-objective',
        status: 'failed',
        detail: `Objective '${objective}' is underdetermined; preserved in unresolvedGoals without fabrication`,
        constituentAddresses: [],
        durationMs: Date.now() - t0,
      });
      const plan: ExecutionPlanRecord = {
        id: `plan-${sha256Short(objective + Date.now(), 8)}`,
        objective,
        targetAddress: '',
        status: 'unresolved',
        strategyUsed: 'none',
        fallbackTriggered: false,
        missingConstraints: missing,
        steps,
        producedAddresses: [],
        createdAt: new Date().toISOString(),
      };
      this.plans.push(plan);
      this.savePlans();
      return { plan };
    }

    steps.push({
      stepIndex: 1,
      phase: 'resolve-objective',
      status: 'completed',
      detail: `Parsed ${tokens.length} semantic tokens: [${tokens.slice(0, 8).join(', ')}]`,
      constituentAddresses: [],
      durationMs: Date.now() - t0 + 1,
    });

    // Step 2: Identify constraints & active learned rules
    const t1 = Date.now();
    const activeRules = this.hypergraph.listRules().filter((r) => r.active);
    steps.push({
      stepIndex: 2,
      phase: 'identify-constraints',
      status: 'completed',
      detail: `Bound ${activeRules.length} active symbolic rule(s) & sandbox execution constraints`,
      constituentAddresses: activeRules.map((r) => r.ontologicalAddress),
      durationMs: Date.now() - t1 + 1,
    });

    // Step 3: Discover existing compatible constituents (including previously constructed composites!)
    const t2 = Date.now();
    const discovered = this.hypergraph.discoverCapabilities(tokens, true).slice(0, 4);
    steps.push({
      stepIndex: 3,
      phase: 'discover-constituents',
      status: 'completed',
      detail:
        discovered.length > 0
          ? `Discovered ${discovered.length} reusable constituent(s): ${discovered.map((d) => d.name).join(', ')}`
          : 'No exact composite match; composing from base primitives',
      constituentAddresses: discovered.map((d) => d.ontologicalAddress),
      durationMs: Date.now() - t2 + 1,
    });

    // Step 4: Detect gaps
    const t3 = Date.now();
    const slug = sanitizeSlug(tokens.slice(0, 4).join('-')) || 'synthesized-unit';
    const domainAction = this.classifyDomainIntent(tokens);
    steps.push({
      stepIndex: 4,
      phase: 'detect-gaps',
      status: 'completed',
      detail: `Identified target synthesis domain '${domainAction}' for constituent '${slug}'`,
      constituentAddresses: [],
      durationMs: Date.now() - t3 + 1,
    });

    // Step 5: Plan trajectory using live self-editable planner-heuristics.mjs
    const t4 = Date.now();
    const plannerMod = await this.selfLogic.loadLiveModule<{
      rankStrategyCandidates: (
        cands: Array<{ strategy: string; hasGuards: boolean; reuseCount: number }>,
        ctx: Record<string, unknown>
      ) => Array<{ strategy: string; hasGuards: boolean; reuseCount: number }>;
      selectRepairOperator: (msg: string) => string;
    }>('planner-heuristics.mjs');

    const ranked = plannerMod.rankStrategyCandidates(
      [
        {
          strategy: 'reuseExistingConstituent',
          hasGuards: false,
          reuseCount: discovered.length,
        },
        {
          strategy: 'ruleGuidedNormalization',
          hasGuards: true,
          reuseCount: activeRules.length,
        },
        {
          strategy: 'defensiveFallbackSynthesis',
          hasGuards: true,
          reuseCount: 0,
        },
      ],
      { requireStrictValidation: true }
    );
    const chosenStrategy = ranked[0]?.strategy ?? 'ruleGuidedNormalization';
    steps.push({
      stepIndex: 5,
      phase: 'plan-trajectory',
      status: 'completed',
      detail: `Live planner-heuristics selected strategy '${chosenStrategy}'`,
      constituentAddresses: [],
      durationMs: Date.now() - t4 + 1,
    });

    // Step 6: Synthesize TypeScript code deterministically (with optional initial failure mode to verify recovery)
    const t5 = Date.now();
    const exportFnName = 'execute';
    const operatorsMod = await this.selfLogic.loadLiveModule<{
      applyRepairOperator: (src: string, op: string) => string;
      synthesizeReducerBody: (field: string) => string;
    }>('synthesis-operators.mjs');

    let tsSource = this.generateDeterministicTypeScript({
      slug,
      domainAction,
      tokens,
      discovered,
      reducerBody: operatorsMod.synthesizeReducerBody(tokens.find((t) => ['score', 'latency', 'amount', 'price', 'value', 'temp'].includes(t)) ?? 'value'),
      injectDeliberateZeroDivisorBug: Boolean(req.simulateInitialFailure),
    });

    const tsPath = resolveConfinedPath(MODULES_DIR, `${slug}.ts`);
    const mjsPath = resolveConfinedPath(MODULES_DIR, `${slug}.mjs`);
    atomicWriteFile(tsPath, tsSource);

    steps.push({
      stepIndex: 6,
      phase: 'synthesize-missing',
      status: 'completed',
      detail: `Generated ${tsSource.split('\n').length} lines of TypeScript source at ${slug}.ts`,
      constituentAddresses: [],
      durationMs: Date.now() - t5 + 1,
    });

    // Step 7: Compile & test in isolated Linux subprocess
    const t6 = Date.now();
    let compiled = await compileTypeScriptModule(tsSource, 'ts');
    if (compiled.ok) {
      atomicWriteFile(mjsPath, compiled.compiledJs);
    }

    const testPayload = req.inputSample ?? this.buildSampleInputForDomain(domainAction);
    let execRes = compiled.ok
      ? await runIsolatedModuleExecution({
          moduleFilePath: mjsPath,
          exportName: exportFnName,
          args: [testPayload],
        })
      : { ok: false, result: null, error: compiled.errors.join('; '), durationMs: 0 };

    const validateResult = (res: typeof execRes): { ok: boolean; reason?: string } => {
      if (!res.ok) return { ok: false, reason: res.error };
      if (res.result && typeof res.result === 'object' && 'error' in (res.result as Record<string, unknown>)) {
        return { ok: false, reason: String((res.result as Record<string, unknown>).error) };
      }
      if (res.result && typeof res.result === 'object' && 'ratio' in (res.result as Record<string, unknown>)) {
        const ratio = (res.result as Record<string, unknown>).ratio;
        if (ratio === null || !Number.isFinite(Number(ratio))) {
          return { ok: false, reason: 'Division by zero produced non-finite ratio' };
        }
      }
      return { ok: true };
    };

    let check = validateResult(execRes);
    let fallbackTriggered = false;
    let failureReason: string | undefined;

    steps.push({
      stepIndex: 7,
      phase: 'compile-and-test',
      status: check.ok ? 'completed' : 'failed',
      detail: check.ok
        ? `Compiled via esbuild and passed isolated subprocess execution (${execRes.durationMs}ms)`
        : `Execution validation failed: ${check.reason}`,
      constituentAddresses: [],
      durationMs: Date.now() - t6 + 1,
    });

    // Step 8: Autonomous Recovery & Repair if Step 7 failed
    if (!check.ok) {
      const t7 = Date.now();
      fallbackTriggered = true;
      failureReason = check.reason;
      const repairOp = plannerMod.selectRepairOperator(check.reason ?? 'division by zero');
      tsSource = operatorsMod.applyRepairOperator(tsSource, repairOp);
      // Also guard explicit throw/zero-denominator pattern in synthesized code
      tsSource = tsSource.replace(/throw new Error\(['"]Division by zero['"]\);/g, 'const safeDenom = denom === 0 ? 1 : denom;');
      atomicWriteFile(tsPath, tsSource);

      compiled = await compileTypeScriptModule(tsSource, 'ts');
      if (compiled.ok) {
        atomicWriteFile(mjsPath, compiled.compiledJs);
        execRes = await runIsolatedModuleExecution({
          moduleFilePath: mjsPath,
          exportName: exportFnName,
          args: [testPayload],
        });
        check = validateResult(execRes);
      }

      steps.push({
        stepIndex: 8,
        phase: 'recover-and-repair',
        status: check.ok ? 'repaired' : 'failed',
        detail: check.ok
          ? `Applied repair operator '${repairOp}', recompiled, and passed subprocess validation`
          : `Recovery failed: ${check.reason ?? execRes.error}`,
        constituentAddresses: [],
        durationMs: Date.now() - t7 + 1,
      });

      this.hypergraph.recordEvent({
        cyclePhase: 'Validate',
        kind: 'recover',
        summary: `Autonomous repair (${repairOp}) recovered '${slug}' after failure: ${failureReason}`,
        addresses: [],
        success: check.ok,
      });
    } else {
      steps.push({
        stepIndex: 8,
        phase: 'recover-and-repair',
        status: 'skipped',
        detail: 'Primary synthesis passed all assertions; repair unnecessary',
        constituentAddresses: [],
        durationMs: 0,
      });
    }

    // Step 9 & 10: Register Constituent, Hyperedges, Mount if requested, and Evolve Planner Weights
    const t8 = Date.now();
    const shouldMount = req.mountAsService !== false;
    const node = this.hypergraph.registerConstituent({
      name: slug,
      identity: {
        intrinsicKind: discovered.length > 0 ? 'composite' : 'module',
        rootSignature: `synth:${slug}`,
        baseTypeSignature: { input: 'unknown', output: 'Record<string, unknown>' },
      },
      locus: shouldMount ? 'pa-mount' : 'ki-bench',
      extensions: inferExtensionsFromSemantics(tokens),
      parentAddresses: discovered.map((d) => d.ontologicalAddress),
      codePath: mjsPath,
      mountSlug: shouldMount ? slug : undefined,
      mounted: shouldMount && check.ok,
      executable: check.ok,
      status: check.ok ? (shouldMount ? 'mounted' : 'active') : 'failed',
      properties: {
        objective,
        domainAction,
        exportName: exportFnName,
        tsPath,
        discoveredParents: discovered.map((d) => d.name),
        lastResult: execRes.result,
      },
    });

    if (discovered.length > 0) {
      this.hypergraph.registerHyperedge({
        name: `compose-${slug}`,
        kind: 'composition',
        extension: 'an',
        roles: {
          ingredients: discovered.map((d) => d.ontologicalAddress),
          composite: [node.ontologicalAddress],
        },
        provenance: `SymbolicSynthesizer:${slug}`,
      });
    }

    if (fallbackTriggered && check.ok) {
      this.hypergraph.registerHyperedge({
        name: `recover-${slug}`,
        kind: 'repair-recovery',
        extension: 'ul',
        roles: {
          repaired: [node.ontologicalAddress],
        },
        provenance: `AutonomousRecovery:${failureReason ?? 'repair'}`,
      });
    }

    if (shouldMount && check.ok) {
      const serviceMetaPath = resolveConfinedPath(SERVICES_DIR, `${slug}.service.json`);
      atomicWriteFile(
        serviceMetaPath,
        JSON.stringify(
          {
            slug,
            name: slug,
            ontologicalAddress: node.ontologicalAddress,
            modulePath: mjsPath,
            exportName: exportFnName,
            description: objective,
            constituentDependencies: discovered.map((d) => d.ontologicalAddress),
          },
          null,
          2
        )
      );
    }

    steps.push({
      stepIndex: 9,
      phase: 'assemble-system',
      status: 'completed',
      detail: `Assembled ${discovered.length > 0 ? 'composite' : 'standalone'} constituent at ${node.ontologicalAddress}`,
      constituentAddresses: [node.ontologicalAddress, ...discovered.map((d) => d.ontologicalAddress)],
      durationMs: Date.now() - t8 + 1,
    });

    steps.push({
      stepIndex: 10,
      phase: 'register-and-mount',
      status: check.ok ? 'completed' : 'failed',
      detail:
        shouldMount && check.ok
          ? `Registered in hypergraph and mounted live at /api/mounted/${slug}`
          : 'Registered in hypergraph',
      constituentAddresses: [node.ontologicalAddress],
      durationMs: 1,
    });

    this.hypergraph.resolveGoalByObjective(objective);

    await this.selfLogic.evolvePlannerWeights({
      strategy: chosenStrategy,
      succeeded: check.ok,
      recovered: fallbackTriggered,
    });

    this.hypergraph.recordEvent({
      cyclePhase: 'Mount',
      kind: 'synthesize',
      summary: `${fallbackTriggered ? 'Recovered & built' : 'Built'} '${slug}' (${node.ontologicalAddress})`,
      addresses: [node.ontologicalAddress],
      success: check.ok,
    });

    const plan: ExecutionPlanRecord = {
      id: `plan-${sha256Short(`${objective}:${Date.now()}`, 8)}`,
      objective,
      targetAddress: node.ontologicalAddress,
      status: check.ok ? (fallbackTriggered ? 'recovered' : 'succeeded') : 'failed',
      strategyUsed: chosenStrategy,
      fallbackTriggered,
      failureReason,
      steps,
      producedAddresses: [node.ontologicalAddress],
      mountedEndpoint: shouldMount && check.ok ? `/api/mounted/${slug}` : undefined,
      createdAt: new Date().toISOString(),
    };
    this.plans.push(plan);
    this.savePlans();

    return {
      plan,
      createdConstituent: node,
      executionOutput: execRes.result,
    };
  }

  private classifyDomainIntent(tokens: string[]): string {
    const joined = tokens.join(' ');
    if (/(invoice|tax|order|price|ledger|billing|discount)/.test(joined)) return 'invoice-pricing';
    if (/(telemetry|sensor|anomaly|score|stats|aggregate|stream|metric|latency)/.test(joined)) return 'telemetry-analytics';
    if (/(ratio|divide|rate|quotient|conversion)/.test(joined)) return 'ratio-evaluator';
    if (/(validate|schema|contract|sanitize|normalize|clean)/.test(joined)) return 'record-normalizer';
    return 'composite-pipeline';
  }

  private buildSampleInputForDomain(domainAction: string): Record<string, unknown> {
    switch (domainAction) {
      case 'invoice-pricing':
        return {
          items: [
            { sku: 'A-100', price_cents: 2500, qty: 2 },
            { sku: 'B-200', price_cents: 1500, qty: 1 },
          ],
          taxRate: 0.08,
        };
      case 'telemetry-analytics':
        return {
          items: [
            { node: 'n1', value: 18, latency_ms: 24 },
            { node: 'n2', value: 42, latency_ms: 95 },
            { node: 'n3', value: 21, latency_ms: 28 },
          ],
        };
      case 'ratio-evaluator':
        return { numerator: 120, denominator: 0 };
      default:
        return {
          records: [
            { event_name: 'ingest', duration_ms: '45', amount_cents: 3200 },
            { event_name: 'route', duration_ms: '12', amount_cents: 1800 },
          ],
        };
    }
  }

  private generateDeterministicTypeScript(params: {
    slug: string;
    domainAction: string;
    tokens: string[];
    discovered: ConstituentNode[];
    reducerBody: string;
    injectDeliberateZeroDivisorBug: boolean;
  }): string {
    const parentComment =
      params.discovered.length > 0
        ? `// Composed from hypergraph constituents: ${params.discovered.map((d) => d.ontologicalAddress).join(', ')}`
        : '// Synthesized deterministically from finite symbolic primitives';

    if (params.domainAction === 'ratio-evaluator' || params.injectDeliberateZeroDivisorBug) {
      return `${parentComment}
export function execute(input: { numerator?: number; denominator?: number; items?: Array<{ value?: number }> }) {
  const num = Number(input?.numerator ?? 100);
  const denom = Number(input?.denominator ?? 0);
  ${
    params.injectDeliberateZeroDivisorBug
      ? `if (denom === 0) { throw new Error('Division by zero'); }
  const ratio = num / denom;`
      : `const safeDenom = denom === 0 ? 1 : denom;
  const ratio = Number((num / safeDenom).toFixed(4));`
  }
  return {
    constituent: ${JSON.stringify(params.slug)},
    numerator: num,
    denominator: denom,
    ratio: Number(ratio.toFixed(4)),
    guarded: denom === 0,
  };
}
`;
    }

    if (params.domainAction === 'invoice-pricing') {
      return `${parentComment}
export function execute(input: { items?: Array<{ sku?: string; price_cents?: number; price?: number; qty?: number }>; taxRate?: number }) {
  const items = Array.isArray(input?.items) ? input.items : [];
  const taxRate = Number.isFinite(Number(input?.taxRate)) ? Number(input?.taxRate) : 0.08;
  const lineItems = items.map((item) => {
    const unitDollars = typeof item.price_cents === 'number' ? item.price_cents / 100 : Number(item.price ?? 0);
    const qty = Number(item.qty ?? 1);
    const subtotal = Number((unitDollars * qty).toFixed(2));
    return { sku: item.sku ?? 'unknown', qty, unitDollars, subtotal };
  });
  const subtotal = Number(lineItems.reduce((acc, li) => acc + li.subtotal, 0).toFixed(2));
  const tax = Number((subtotal * taxRate).toFixed(2));
  const total = Number((subtotal + tax).toFixed(2));
  return {
    constituent: ${JSON.stringify(params.slug)},
    lineCount: lineItems.length,
    subtotal,
    tax,
    total,
    lineItems,
  };
}
`;
    }

    if (params.domainAction === 'telemetry-analytics') {
      return `${parentComment}
export function execute(input: { items?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>) {
  const items = Array.isArray(input) ? input : (Array.isArray(input?.items) ? input.items : []);
  ${params.reducerBody}
  const anomalies = items.filter((item) => Number(item?.value ?? 0) > mean * 1.35 || Number(item?.latency_ms ?? 0) > 80);
  return {
    constituent: ${JSON.stringify(params.slug)},
    stats: { count, sum, mean, min, max },
    anomalyCount: anomalies.length,
    anomalies,
  };
}
`;
    }

    return `${parentComment}
export function execute(input: { records?: Array<Record<string, unknown>> } | Record<string, unknown>) {
  const rawList = Array.isArray((input as { records?: unknown[] })?.records)
    ? (input as { records: Array<Record<string, unknown>> }).records
    : Array.isArray(input)
      ? input
      : [input && typeof input === 'object' ? (input as Record<string, unknown>) : {}];

  const normalized = rawList.map((row) => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row || {})) {
      const camel = k.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
      out[camel] = typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : v;
      if (k.endsWith('_cents') && typeof v === 'number') {
        out[k.replace(/_cents$/, 'Dollars')] = Number((v / 100).toFixed(2));
      }
    }
    return out;
  });

  return {
    constituent: ${JSON.stringify(params.slug)},
    processedCount: normalized.length,
    normalized,
  };
}
`;
  }
}
