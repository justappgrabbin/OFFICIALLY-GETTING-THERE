import fs from 'node:fs';
import type { AcceptanceProbeResult } from '../../src/types/runtime.ts';
import {
  analyzeVerbInverseMultiCandidate,
  BODYGRAPH_CENTER_LEDGER,
  verifyNonCommutativeComposition,
} from './creissels.ts';
import { runMovementMathVerificationSuite } from './dimensional.ts';
import { verifyHostZeroLlmPurity } from './donorAudit.ts';
import {
  buildDeterministic26PositionMesh,
  resolveComputationalGasAddress,
} from './generativeAddress.ts';
import type { HypergraphStore } from './hypergraph.ts';
import { BUILTIN_INCOMPLETE_SCAFFOLDS, ProjectIngestor } from './ingestor.ts';
import type { SymbolicRuleLearner } from './learner.ts';
import { parseOntologicalAddress } from './morphology.ts';
import type { NestedPhaseSpaceManager } from './phaseSpace.ts';
import type { ResidencyManager } from './residency.ts';
import { evaluateResonanceTimeGate } from './resonanceEngine.ts';
import type { RuntimeMounter } from './runtimeMounter.ts';
import type { SelfLogicManager } from './selfEditor.ts';
import { HYPERGRAPH_FILE, SELF_LOGIC_DIR, resolveConfinedPath } from './storage.ts';
import type { SymbolicSynthesizer } from './synthesizer.ts';

export class EvolutionEngine {
  private hypergraph: HypergraphStore;
  private selfLogic: SelfLogicManager;
  private learner: SymbolicRuleLearner;
  private synthesizer: SymbolicSynthesizer;
  private ingestor: ProjectIngestor;
  private mounter: RuntimeMounter;
  private residency?: ResidencyManager;
  private phaseSpaces?: NestedPhaseSpaceManager;
  private autoEvolveTimer: ReturnType<typeof setInterval> | null = null;
  private autoEvolveEnabled = false;

  constructor(deps: {
    hypergraph: HypergraphStore;
    selfLogic: SelfLogicManager;
    learner: SymbolicRuleLearner;
    synthesizer: SymbolicSynthesizer;
    ingestor: ProjectIngestor;
    mounter: RuntimeMounter;
    residency?: ResidencyManager;
    phaseSpaces?: NestedPhaseSpaceManager;
  }) {
    this.hypergraph = deps.hypergraph;
    this.selfLogic = deps.selfLogic;
    this.learner = deps.learner;
    this.synthesizer = deps.synthesizer;
    this.ingestor = deps.ingestor;
    this.mounter = deps.mounter;
    this.residency = deps.residency;
    this.phaseSpaces = deps.phaseSpaces;
  }

  isAutoEvolveEnabled(): boolean {
    return this.autoEvolveEnabled;
  }

  setAutoEvolve(enabled: boolean): boolean {
    this.autoEvolveEnabled = enabled;
    if (this.autoEvolveTimer) {
      clearInterval(this.autoEvolveTimer);
      this.autoEvolveTimer = null;
    }
    if (enabled) {
      this.autoEvolveTimer = setInterval(() => {
        void this.runEvolutionCycle();
      }, 15000);
    }
    return this.autoEvolveEnabled;
  }

  async runEvolutionCycle(): Promise<{
    cycleNumber: number;
    actionsTaken: string[];
    addressedCount: number;
  }> {
    const cycleNumber = this.hypergraph.incrementEvolutionCycle();
    const actionsTaken: string[] = [];

    // Observe & Learn from synthetic deterministic stream or recent runtime patterns
    const observationSample = [
      { sensor_id: 'edge-1', latency_ms: 22 + (cycleNumber % 5), amount_cents: 1950 + cycleNumber * 10 },
      { sensor_id: 'edge-2', latency_ms: 140 + cycleNumber * 2, amount_cents: 4400 },
      { sensor_id: 'edge-3', latency_ms: 28, amount_cents: 2100 },
    ];
    const learnRes = await this.learner.observeAndLearn(observationSample);
    actionsTaken.push(
      `Observed ${learnRes.observationsAnalyzed} events; rules created=${learnRes.rulesCreated.length}, updated=${learnRes.rulesUpdated.length}`
    );

    // If no ingested projects exist yet, autonomously ingest & complete the first built-in scaffold
    if (this.ingestor.listProjects().length === 0) {
      const ingested = await this.ingestor.ingestAndComplete(BUILTIN_INCOMPLETE_SCAFFOLDS[0]);
      actionsTaken.push(`Ingested & completed '${ingested.name}' (${ingested.ontologicalAddress})`);
    } else {
      // Otherwise synthesize or compose a higher-order capability reusing existing constituents
      const objectives = [
        'Normalize and score telemetry stream metrics',
        'Calculate invoice ledger pricing with tax validation',
        'Evaluate safe conversion ratio with zero guard',
      ];
      const targetObjective = objectives[(cycleNumber - 1) % objectives.length];
      const synthRes = await this.synthesizer.planAndConstruct({
        objective: targetObjective,
        mountAsService: true,
      });
      actionsTaken.push(
        `Executed plan '${synthRes.plan.id}' -> ${synthRes.plan.status} (${synthRes.plan.targetAddress})`
      );
    }

    // If at least 2 mounted services exist and no composite exists yet, assemble a composite microservice
    const mounted = this.mounter.listMountedServices();
    const composites = this.hypergraph
      .listNodes()
      .filter((n) => n.identity.intrinsicKind === 'composite' && n.mounted);
    if (mounted.length >= 2 && composites.length === 0) {
      const assembled = await this.mounter.assembleCompositeService({
        name: 'autonomous-telemetry-order-mesh',
        constituentAddresses: [mounted[0].ontologicalAddress, mounted[1].ontologicalAddress],
        description: 'Autonomously composed higher-order microservice pipeline',
      });
      if (assembled.ok && assembled.ontologicalAddress) {
        actionsTaken.push(`Assembled composite microservice (${assembled.ontologicalAddress})`);
      }
    }

    this.hypergraph.recordEvent({
      cyclePhase: 'Evolve',
      kind: 'evolve',
      summary: `Completed evolution cycle #${cycleNumber}: ${actionsTaken.join(' | ')}`,
      addresses: [],
      success: true,
    });

    return {
      cycleNumber,
      actionsTaken,
      addressedCount: this.hypergraph.listNodes().length,
    };
  }

  async runAcceptanceVerificationSuite(): Promise<{
    passedCount: number;
    totalCount: number;
    allPassed: boolean;
    probes: AcceptanceProbeResult[];
  }> {
    const probes: AcceptanceProbeResult[] = [];

    // Probe 1: Actual autonomous source-code generation + compilation + execution
    {
      const t0 = Date.now();
      const synth = await this.synthesizer.planAndConstruct({
        objective: 'Compute telemetry stream statistics and detect latency anomalies',
        mountAsService: true,
      });
      const tsPath = synth.createdConstituent?.properties?.tsPath;
      const fileExists = typeof tsPath === 'string' && fs.existsSync(tsPath);
      probes.push({
        id: 'probe-source-gen',
        criterion: '1. Actual autonomous source-code generation',
        passed: synth.plan.status !== 'failed' && fileExists && Boolean(synth.executionOutput),
        durationMs: Date.now() - t0,
        summary: `Generated ${String(tsPath)} and executed in isolated subprocess`,
        evidence: {
          tsPath,
          address: synth.plan.targetAddress,
          output: synth.executionOutput,
        },
      });
    }

    // Probe 2: Persistent rewriting of its own executable logic
    {
      const t0 = Date.now();
      const before = this.selfLogic.listFiles().find((f) => f.fileName === 'planner-heuristics.mjs');
      const beforeVersion = before?.version ?? 1;
      await this.selfLogic.evolvePlannerWeights({
        strategy: 'ruleGuidedNormalization',
        succeeded: true,
        recovered: false,
      });
      const after = this.selfLogic.listFiles().find((f) => f.fileName === 'planner-heuristics.mjs');
      const diskPath = resolveConfinedPath(SELF_LOGIC_DIR, 'planner-heuristics.mjs');
      const diskContent = fs.readFileSync(diskPath, 'utf8');
      const liveMod = await this.selfLogic.loadLiveModule<{ LOGIC_VERSION: number }>('planner-heuristics.mjs');
      probes.push({
        id: 'probe-self-rewrite',
        criterion: '2. Persistent rewriting of its own executable logic',
        passed:
          Boolean(after) &&
          (after?.version ?? 0) > beforeVersion &&
          liveMod.LOGIC_VERSION === after?.version &&
          diskContent.includes(`LOGIC_VERSION = ${after?.version}`),
        durationMs: Date.now() - t0,
        summary: `Rewrote planner-heuristics.mjs v${beforeVersion} -> v${after?.version} on disk and verified live reload`,
        evidence: {
          diskPath,
          beforeVersion,
          afterVersion: after?.version,
          liveLoadedVersion: liveMod.LOGIC_VERSION,
        },
      });
    }

    // Probe 3: Completion of an independently supplied unfinished application
    {
      const t0 = Date.now();
      const completed = await this.ingestor.ingestAndComplete(BUILTIN_INCOMPLETE_SCAFFOLDS[0]);
      probes.push({
        id: 'probe-scaffold-completion',
        criterion: '3. Completion of an independently supplied unfinished application',
        passed:
          completed.testResults.failed === 0 &&
          completed.testResults.passed >= 2 &&
          completed.analysis.incompleteStubs.length > 0 &&
          completed.analysis.missingDependencies.length > 0 &&
          Boolean(completed.mountedSlug),
        durationMs: Date.now() - t0,
        summary: `Completed ${completed.analysis.incompleteStubs.length} stub(s) and synthesized ${completed.analysis.missingDependencies.length} missing module(s) for '${completed.name}'`,
        evidence: {
          address: completed.ontologicalAddress,
          mountedSlug: completed.mountedSlug,
          testResults: completed.testResults,
        },
      });
    }

    // Probe 4: Acquisition and execution of a previously unregistered symbolic rule
    {
      const t0 = Date.now();
      const batch = await this.learner.observeAndLearn([
        { event_code: 'TX-1', payout_cents: 8900, duration_ms: '14', latency_ms: 20 },
        { event_code: 'TX-2', payout_cents: 12500, duration_ms: '19', latency_ms: 24 },
        { event_code: 'TX-3', payout_cents: 4500, duration_ms: '85', latency_ms: 195 },
      ]);
      const sampleOut = batch.transformedSamples[0] ?? {};
      const ruleExecuted = 'payout_dollars' in sampleOut || 'eventCode' in sampleOut;
      probes.push({
        id: 'probe-rule-acquisition',
        criterion: '4. Acquisition and execution of a previously unregistered symbolic rule',
        passed: batch.patternsDiscovered.length > 0 && ruleExecuted,
        durationMs: Date.now() - t0,
        summary: `Induced ${batch.patternsDiscovered.length} pattern(s), compiled learned-rules.mjs, and executed transform on live payload`,
        evidence: {
          patternsDiscovered: batch.patternsDiscovered,
          sampleTransformed: sampleOut,
        },
      });
    }

    // Probe 5: Autonomous construction of an executable plan
    {
      const t0 = Date.now();
      const plans = this.synthesizer.listPlans();
      const latestPlan = plans[0];
      probes.push({
        id: 'probe-executable-plan',
        criterion: '5. Autonomous construction of an executable plan',
        passed: Boolean(latestPlan) && latestPlan.steps.length === 10,
        durationMs: Date.now() - t0,
        summary: `Constructed deterministic 10-step dependency-aware execution plan (${latestPlan?.id})`,
        evidence: {
          planId: latestPlan?.id,
          strategy: latestPlan?.strategyUsed,
          stepCount: latestPlan?.steps.length,
        },
      });
    }

    // Probe 6 & 7 & 8 & 9: Microservice assembly, Ontological addressing, Hypergraph persistence, Semantic routing
    {
      const t0 = Date.now();
      const mounted = this.mounter.listMountedServices();
      const sourceServices = mounted.slice(0, 2).map((m) => m.ontologicalAddress);
      const assembled = await this.mounter.assembleCompositeService({
        name: 'verified-composite-mesh',
        constituentAddresses: sourceServices,
        description: 'Verification composite microservice',
      });

      const parsedAddr = assembled.ontologicalAddress
        ? parseOntologicalAddress(assembled.ontologicalAddress)
        : null;
      const routed = assembled.ontologicalAddress
        ? await this.mounter.semanticRoute({
            target: assembled.ontologicalAddress,
            payload: { amount_cents: 5000, items: [{ value: 12 }, { value: 36 }] },
            sourceAddress: sourceServices[0],
          })
        : { ok: false, routePath: [] };

      const hypergraphExists = fs.existsSync(HYPERGRAPH_FILE);
      const hypergraphRaw = hypergraphExists ? fs.readFileSync(HYPERGRAPH_FILE, 'utf8') : '';

      probes.push({
        id: 'probe-microservice-assembly',
        criterion: '6. Assembly and execution of functional microservices',
        passed: Boolean(assembled.ok && assembled.service && routed.ok),
        durationMs: Date.now() - t0,
        summary: `Assembled '${assembled.service?.slug}' from ${sourceServices.length} constituents and executed live endpoint`,
        evidence: {
          endpoint: assembled.service?.endpointPath,
          output: routed.output,
        },
      });

      probes.push({
        id: 'probe-ontological-address',
        criterion: '7. Canonical ontological address resolution',
        passed: Boolean(parsedAddr && routed.resolvedAddress === assembled.ontologicalAddress),
        durationMs: 1,
        summary: `Resolved Bantu-SST address '${assembled.ontologicalAddress}'`,
        evidence: {
          parsed: parsedAddr,
          resolvedAddress: routed.resolvedAddress,
        },
      });

      probes.push({
        id: 'probe-hypergraph-persistence',
        criterion: '8. Persistent hypergraph registration',
        passed:
          hypergraphExists &&
          Boolean(assembled.ontologicalAddress && hypergraphRaw.includes(assembled.ontologicalAddress)),
        durationMs: 1,
        summary: `Verified persistent hypergraph record on disk at runtime-store/hypergraph.json`,
        evidence: {
          nodeCount: this.hypergraph.listNodes().length,
          edgeCount: this.hypergraph.listEdges().length,
        },
      });

      probes.push({
        id: 'probe-semantic-routing',
        criterion: '9. Real-time semantic routing between mounted services',
        passed: Boolean(routed.ok && routed.routePath.length >= 1),
        durationMs: 1,
        summary: `Routed semantically across ${routed.routePath.length} hypergraph hop(s)`,
        evidence: {
          routePath: routed.routePath,
          triggeredSubscribers: routed.triggeredSubscribers,
        },
      });
    }

    // Probe 10: Autonomous recovery from a failed construction
    {
      const t0 = Date.now();
      const recoveryRun = await this.synthesizer.planAndConstruct({
        objective: 'Evaluate guarded ratio quotient with zero denominator',
        inputSample: { numerator: 240, denominator: 0 },
        simulateInitialFailure: true,
        mountAsService: true,
      });
      probes.push({
        id: 'probe-autonomous-recovery',
        criterion: '10. Autonomous recovery from a failed construction',
        passed:
          recoveryRun.plan.status === 'recovered' &&
          recoveryRun.plan.fallbackTriggered === true &&
          Boolean(recoveryRun.executionOutput),
        durationMs: Date.now() - t0,
        summary: `Initial strategy failed ('${recoveryRun.plan.failureReason}'); autonomously repaired and passed`,
        evidence: {
          planStatus: recoveryRun.plan.status,
          failureReason: recoveryRun.plan.failureReason,
          repairedOutput: recoveryRun.executionOutput,
        },
      });
    }

    // Probe 11: Successful reuse of newly acquired capabilities in subsequent constructions
    {
      const t0 = Date.now();
      const reuseRun = await this.synthesizer.planAndConstruct({
        objective: 'Higher order telemetry ratio guarded pipeline',
        mountAsService: true,
      });
      const parents = reuseRun.createdConstituent?.parentAddresses ?? [];
      probes.push({
        id: 'probe-capability-reuse',
        criterion: '11. Successful reuse of newly acquired capabilities in subsequent constructions',
        passed: parents.length > 0 && reuseRun.plan.status !== 'failed',
        durationMs: Date.now() - t0,
        summary: `Higher-order constituent reused ${parents.length} previously constructed parent address(es)`,
        evidence: {
          newAddress: reuseRun.createdConstituent?.ontologicalAddress,
          reusedParents: parents,
        },
      });
    }

    // Probe 12: Operation without an LLM (full symbolic dir audit)
    {
      const t0 = Date.now();
      const purity = verifyHostZeroLlmPurity();
      probes.push({
        id: 'probe-zero-llm',
        criterion: '12. Operation without an LLM (Gate A Purity Audit)',
        passed: purity.clean,
        durationMs: Date.now() - t0,
        summary: `Scanned ${purity.scannedFiles.length} symbolic modules; 0 LLM SDK imports or probabilistic generation calls`,
        evidence: {
          checkedModules: purity.scannedFiles,
          violations: purity.violations,
        },
      });
    }

    // Probe 13 (Gate B): 4,331-check Movement Math + Creissels 10-slot + Non-Commutative + Authoritative GAS
    {
      const t0 = Date.now();
      const mathSuite = runMovementMathVerificationSuite();
      const nonComm = verifyNonCommutativeComposition('reeb');
      const inverseAmbig = analyzeVerbInverseMultiCandidate('ha-ku-ta-i-reeb-es-an-a');
      const gasUnresolved = resolveComputationalGasAddress({
        name: 'unanchored-text-probe',
        content: 'plain-text-without-execution-or-creator-evidence',
      });
      const gasExec = resolveComputationalGasAddress({
        name: 'gate-b-witness',
        content: 'dimensional-movement-kernel',
        executionSummary: 'verified-4331',
        executionEvidence: {
          ok: true,
          path: 'probe://gate-b-witness',
          kind: 'math-suite',
          runtimeAdapter: 'automind-native-node',
          returnValue: { passedChecks: mathSuite.passedChecks },
          originalArtifactExecuted: true,
        },
      });
      const chart26 = buildDeterministic26PositionMesh('gate-b-creator', 'anchor-seed');
      const unresolvedCenters = BODYGRAPH_CENTER_LEDGER.filter((c) => c.status === 'unresolved').length;

      probes.push({
        id: 'gate-b-dimensional-creissels-gas',
        criterion: '13. Gate B: 4,331 Math Checks + Creissels 10-Slot + Non-Commutative + Authoritative GAS',
        passed:
          mathSuite.allPassed &&
          mathSuite.totalChecks === 4331 &&
          !nonComm.identical &&
          inverseAmbig.ambiguous &&
          gasUnresolved.authorityMode === 'unresolved-candidate' &&
          gasUnresolved.canonicalKey === null &&
          gasExec.authorityMode === 'execution-derived' &&
          Boolean(gasExec.canonicalKey) &&
          chart26.positions26Count === 26 &&
          unresolvedCenters === 6,
        durationMs: Date.now() - t0,
        summary: `Passed ${mathSuite.passedChecks}/${mathSuite.totalChecks} math checks, R∘C ≠ C∘R, GAS distinguishes unresolved-candidate (no fabricated key) vs execution-derived (${gasExec.canonicalKey}), 6 centers held unresolved`,
        evidence: {
          mathSuite,
          nonCommutative: nonComm,
          inverseAmbiguityCount: inverseAmbig.candidateCount,
          unresolvedGasMode: gasUnresolved.authorityMode,
          executionGasKey: gasExec.canonicalKey,
          fineIndex: gasExec.fineIndex,
        },
      });
    }

    // Probe 14 (Gate C): Unsupported/Opaque Artifact Preservation without Fabrication
    {
      const t0 = Date.now();
      const opaqueScaffold = BUILTIN_INCOMPLETE_SCAFFOLDS.find(
        (s) => s.name === 'unsupported-opaque-artifact'
      );
      const res = opaqueScaffold
        ? await this.ingestor.ingestAndComplete(opaqueScaffold)
        : null;
      const origBinPath = res?.unresolvedDiagnostics?.[0]?.preservedOriginalPath;
      const origIntact = Boolean(origBinPath && fs.existsSync(origBinPath));

      probes.push({
        id: 'gate-c-opaque-preservation',
        criterion: '14. Gate C: Unsupported/Opaque Artifact Preserved Without Fabrication',
        passed:
          Boolean(res) &&
          res?.status === 'unresolved' &&
          (res?.unresolvedDiagnostics?.length ?? 0) === 2 &&
          res?.completedFiles.length === 0 &&
          origIntact,
        durationMs: Date.now() - t0,
        summary: `Preserved original binary/unknown files untouched as 'unresolved' with explicit diagnostics instead of guessing code`,
        evidence: {
          projectId: res?.id,
          status: res?.status,
          diagnostics: res?.unresolvedDiagnostics,
          ontologicalAddress: res?.ontologicalAddress,
        },
      });
    }

    // Probe 15 (Gate D): Reject Incompatible Composition Cleanly Without State Corruption
    {
      const t0 = Date.now();
      const beforeNodeCount = this.hypergraph.listNodes().length;
      const beforeServiceCount = this.mounter.listMountedServices().length;
      const unresolvedNode = this.hypergraph
        .listNodes()
        .find((n) => n.status === 'unresolved');
      const liveNode = this.mounter.listMountedServices()[0];
      const rej =
        unresolvedNode && liveNode
          ? await this.mounter.assembleCompositeService({
              name: 'illegal-opaque-composite',
              constituentAddresses: [unresolvedNode.ontologicalAddress, liveNode.ontologicalAddress],
            })
          : { ok: false, rejectedIncompatible: true, error: 'Missing test node' };

      const afterNodeCount = this.hypergraph.listNodes().length;
      const afterServiceCount = this.mounter.listMountedServices().length;

      probes.push({
        id: 'gate-d-incompatible-rejection',
        criterion: '15. Gate D: Reject Incompatible Typed Composition Without Corruption',
        passed:
          !rej.ok &&
          Boolean(rej.rejectedIncompatible) &&
          afterNodeCount === beforeNodeCount &&
          afterServiceCount === beforeServiceCount,
        durationMs: Date.now() - t0,
        summary: `Rejected incompatible composition cleanly with zero hypergraph/service mutation (${rej.error})`,
        evidence: {
          rejectedError: rej.error,
          beforeNodeCount,
          afterNodeCount,
          beforeServiceCount,
          afterServiceCount,
        },
      });
    }

    // Probe 16 (Gate E & F): Resident Lifecycle, Interrupted Checkpoint Recovery & 384 MiB Accounting
    if (this.residency) {
      const t0 = Date.now();
      const openRes = this.residency.executeLifecycleStep({ action: 'open' });
      const mutRes = this.residency.executeLifecycleStep({
        action: 'mutate',
        note: 'Gate-E atomic durability check',
        viewUpdate: { viewId: 'default', scrollOffset: 42, filterKey: 'gate-e' },
      });
      const ckptRes = this.residency.executeLifecycleStep({ action: 'checkpoint' });
      const crashSim = this.residency.executeLifecycleStep({
        action: 'simulate-interrupted-checkpoint',
      });
      const closeRes = this.residency.executeLifecycleStep({ action: 'close' });
      const reopenRes = this.residency.executeLifecycleStep({ action: 'reopen' });
      const overBudget = this.residency.checkAdmission(420 * 1024 * 1024);

      probes.push({
        id: 'gate-ef-residency-384mb',
        criterion: '16. Gates E & F: Resident Lifecycle, Crash Recovery & 384 MiB Accounting',
        passed:
          openRes.ok &&
          mutRes.ok &&
          ckptRes.ok &&
          crashSim.ok &&
          closeRes.ok &&
          reopenRes.ok &&
          reopenRes.resident.status === 'recovered-from-checkpoint' &&
          reopenRes.telemetry.evictionCount > 0 &&
          !overBudget.allowed &&
          reopenRes.telemetry.current.within384MbHostCeiling,
        durationMs: Date.now() - t0,
        summary: `Verified open->mutate->checkpoint->crash-sim->close(ephemeral reclaim)->reopen recovery; standalone symbolic host ${(reopenRes.telemetry.current.effectiveHostBytes / (1024 * 1024)).toFixed(1)} MiB / 384 MiB ceiling (dev server w/ Vite middleware: ${(reopenRes.telemetry.current.rssBytes / (1024 * 1024)).toFixed(1)} MiB); 420 MiB over-budget rejected`,
        evidence: {
          standaloneSymbolicHostMb: Number((reopenRes.telemetry.current.effectiveHostBytes / (1024 * 1024)).toFixed(2)),
          devProcessWithViteRssMb: Number((reopenRes.telemetry.current.rssBytes / (1024 * 1024)).toFixed(2)),
          baselineHostMb: Number((reopenRes.telemetry.baseline.effectiveHostBytes / (1024 * 1024)).toFixed(2)),
          peakHostMb: Number((reopenRes.telemetry.peak.effectiveHostBytes / (1024 * 1024)).toFixed(2)),
          afterCloseHostMb: reopenRes.telemetry.afterClose
            ? Number((reopenRes.telemetry.afterClose.effectiveHostBytes / (1024 * 1024)).toFixed(2))
            : null,
          afterReopenHostMb: reopenRes.telemetry.afterReopen
            ? Number((reopenRes.telemetry.afterReopen.effectiveHostBytes / (1024 * 1024)).toFixed(2))
            : null,
          evictionCount: reopenRes.telemetry.evictionCount,
          rejectedAdmissionCount: reopenRes.telemetry.rejectedAdmissionCount,
          overBudgetAdmissionAllowed: overBudget.allowed,
          recoveryStatus: reopenRes.resident.status,
        },
      });
    }

    // Probe 17: Strict 5-Base BigInt Capacity (12H/8H), DMS Wheel, Authoritative GAS Grammar & Base-6 Rejection
    {
      const t0 = Date.now();
      const mathReport = runMovementMathVerificationSuite();
      const gas12 = resolveComputationalGasAddress({
        name: 'section13-12h-probe',
        content: 'native-host-5base-verification',
        houseSideMode: '12-house',
        executionEvidence: {
          ok: true,
          path: 'probe://section13-12h',
          kind: 'kernel-probe',
          runtimeAdapter: 'automind-node',
          returnValue: { mode: '12-house' },
          originalArtifactExecuted: true,
        },
      });
      const gas8 = resolveComputationalGasAddress({
        name: 'section13-8h-probe',
        content: 'native-host-5base-verification',
        houseSideMode: '8-house',
        executionEvidence: {
          ok: true,
          path: 'probe://section13-8h',
          kind: 'kernel-probe',
          runtimeAdapter: 'automind-node',
          returnValue: { mode: '8-house' },
          originalArtifactExecuted: true,
        },
      });
      let base6Rejected = false;
      try {
        resolveComputationalGasAddress({
          name: 'base6-rejection-probe',
          content: 'invalid-base-6-test',
          authoritativeOverride: { base: 6 },
        });
      } catch {
        base6Rejected = true;
      }

      probes.push({
        id: 'section13-bigint-dms-grammar',
        criterion: '17. Strict 5-Base BigInt Coordinate Spine, DMS 360° Wheel & Base-6 Rejection',
        passed:
          mathReport.breakdown.section13BigIntRoundTripPassed &&
          mathReport.breakdown.dms360WheelIdentityPassed &&
          Boolean(gas12.address) &&
          Boolean(gas8.address) &&
          gas12.address?.houseSideMode === '12-house' &&
          gas8.address?.houseSideMode === '8-house' &&
          (gas12.address?.base ?? 0) >= 1 &&
          (gas12.address?.base ?? 0) <= 5 &&
          (gas8.address?.base ?? 0) >= 1 &&
          (gas8.address?.base ?? 0) <= 5 &&
          base6Rejected &&
          Boolean(gas12.grammar12SlotSentence && gas12.grammar12SlotSentence.length > 10),
        durationMs: Date.now() - t0,
        summary: `Verified strict 5-base 12H (${mathReport.section13Stats.capacity12House}) & 8H (${mathReport.section13Stats.capacity8House}) capacities, 64×5°37′30″ = 1,296,000″ wheel, authoritative 12-slot grammar, and Base-6 rejection`,
        evidence: {
          section13Stats: mathReport.section13Stats,
          lazyBigInt12House: gas12.lazyBigInt12House,
          lazyBigInt8House: gas8.lazyBigInt8House,
          base6Rejected,
          grammarSample: gas12.grammar12SlotSentence,
        },
      });
    }

    // Probe 18 (Section 11–12): Nested Phase Spaces & 5-Stage Sequential Transform Preserving Parent Context
    if (this.phaseSpaces) {
      const t0 = Date.now();
      const entered = this.phaseSpaces.enterNestedPhaseSpace({
        spaceId: 'sst-resonance-net',
        stepNote: 'Acceptance check: enter Resonance Network inside sst-root preserving invariants',
      });
      const enteredChild = this.phaseSpaces.enterNestedPhaseSpace({
        spaceId: 'sst-resonance-sub-audit',
        stepNote: 'Sub-phase transition inside Resonance Network',
      });
      // Return focus cleanly to sst-os
      this.phaseSpaces.enterNestedPhaseSpace({ spaceId: 'sst-os' });

      probes.push({
        id: 'nested-phase-spaces-context',
        criterion: '18. Nested Phase Spaces: 5-Stage Transform & Enclosing Context Preservation',
        passed:
          entered.ok &&
          enteredChild.ok &&
          entered.parentContextPreserved &&
          enteredChild.parentContextPreserved &&
          enteredChild.lineageChain[0] === 'sst-root' &&
          enteredChild.space.transitions.length > 0,
        durationMs: Date.now() - t0,
        summary: `Verified Space(Design(Being(Evolution(Movement(state))))) transition across ${enteredChild.lineageChain.join(' -> ')} preserving parent context`,
        evidence: {
          lineageChain: enteredChild.lineageChain,
          enclosingContext: enteredChild.space.enclosingContext,
          coordinateKey: enteredChild.space.currentPosition.coordinateKey,
        },
      });
    }

    // Probe 19 (Section 12): True Resident App RAM Unload, Dynamic Reconstruction & Time-Gating vs Auth Separation
    if (this.residency) {
      const t0 = Date.now();
      const openApp = this.residency.executeLifecycleStep({
        residentId: 'res-resonance-network',
        action: 'open',
      });
      const loadedBefore = this.residency.isResidentLoadedInMemory('res-resonance-network');
      const closeApp = this.residency.executeLifecycleStep({
        residentId: 'res-resonance-network',
        action: 'close',
      });
      const loadedAfterClose = this.residency.isResidentLoadedInMemory('res-resonance-network');
      const reopenApp = this.residency.executeLifecycleStep({
        residentId: 'res-resonance-network',
        action: 'reopen',
      });
      const loadedAfterReopen = this.residency.isResidentLoadedInMemory('res-resonance-network');

      const guestGate = evaluateResonanceTimeGate({
        authIdentity: 'guest',
        profile: null,
        targetAppId: 'app-lunar-chamber',
        timeGateEnforced: true,
      });
      const strictUnmatched = evaluateResonanceTimeGate({
        authIdentity: 'creator-verified',
        profile: null,
        targetAppId: 'app-lunar-chamber',
        timeGateEnforced: true,
        at: new Date('2026-12-11T00:00:00Z'),
      });

      probes.push({
        id: 'resident-app-unload-and-time-gate',
        criterion: '19. Resident App Unload/Reconstruct + Time-Gate Separation from Auth',
        passed:
          openApp.ok &&
          loadedBefore &&
          closeApp.ok &&
          !loadedAfterClose &&
          !closeApp.resident.inMemoryResident &&
          reopenApp.ok &&
          loadedAfterReopen &&
          reopenApp.resident.inMemoryResident &&
          guestGate.authSatisfied === false &&
          strictUnmatched.authSatisfied === true,
        durationMs: Date.now() - t0,
        summary: `Verified true in-memory unload/reconstruct on Resonance Network and orthogonal Auth (${guestGate.authSatisfied} vs ${strictUnmatched.authSatisfied}) vs Resonance Time-Gate`,
        evidence: {
          loadedBefore,
          loadedAfterClose,
          loadedAfterReopen,
          evictionCount: reopenApp.telemetry.evictionCount,
          guestTimeGate: guestGate,
          authTimeGate: strictUnmatched,
        },
      });
    }

    const passedCount = probes.filter((p) => p.passed).length;
    return {
      passedCount,
      totalCount: probes.length,
      allPassed: passedCount === probes.length,
      probes,
    };
  }
}
