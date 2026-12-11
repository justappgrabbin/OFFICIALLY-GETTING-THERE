import type { SymbolicRule } from '../../src/types/runtime.ts';
import type { HypergraphStore } from './hypergraph.ts';
import { analyzeMorphology } from './morphology.ts';
import type { SelfLogicManager } from './selfEditor.ts';
import { sha256Short } from './storage.ts';

export interface ObservationBatchResult {
  observationsAnalyzed: number;
  patternsDiscovered: string[];
  rulesCreated: SymbolicRule[];
  rulesUpdated: SymbolicRule[];
  contradictionsResolved: number;
  transformedSamples: Array<Record<string, unknown>>;
}

interface CandidatePattern {
  idSeed: string;
  name: string;
  antecedentDescription: string;
  antecedentConditions: SymbolicRule['antecedentConditions'];
  consequentKind: SymbolicRule['consequentKind'];
  consequentCode: string;
  predicateJs: string;
  transformJs: string;
  evidenceCount: number;
  confidence: number;
}

export class SymbolicRuleLearner {
  private hypergraph: HypergraphStore;
  private selfLogic: SelfLogicManager;

  constructor(hypergraph: HypergraphStore, selfLogic: SelfLogicManager) {
    this.hypergraph = hypergraph;
    this.selfLogic = selfLogic;
  }

  async observeAndLearn(observations: Array<Record<string, unknown>>): Promise<ObservationBatchResult> {
    if (observations.length === 0) {
      return {
        observationsAnalyzed: 0,
        patternsDiscovered: [],
        rulesCreated: [],
        rulesUpdated: [],
        contradictionsResolved: 0,
        transformedSamples: [],
      };
    }

    const candidates = this.inducePatterns(observations);
    const rulesCreated: SymbolicRule[] = [];
    const rulesUpdated: SymbolicRule[] = [];
    const patternsDiscovered: string[] = [];
    let contradictionsResolved = 0;

    const existingRules = this.hypergraph.listRules();

    for (const cand of candidates) {
      patternsDiscovered.push(`${cand.name}: ${cand.antecedentDescription}`);
      const existingBySeed = existingRules.find((r) => r.name === cand.name);

      // Check for contradicting rules on the same target field/consequent
      const contradicting = existingRules.find(
        (r) =>
          r.name !== cand.name &&
          r.consequentKind === cand.consequentKind &&
          r.antecedentConditions.some((c) =>
            cand.antecedentConditions.some((cc) => cc.field === c.field && cc.value !== c.value)
          )
      );
      if (contradicting) {
        contradictionsResolved += 1;
        // Refine the existing rule with higher specificity boundary rather than overwriting blindly
        if (cand.confidence >= contradicting.confidence) {
          contradicting.contradictionsResolved += 1;
          contradicting.updatedAt = new Date().toISOString();
          this.hypergraph.upsertRule(contradicting);
        }
      }

      if (existingBySeed) {
        existingBySeed.evidenceCount += cand.evidenceCount;
        existingBySeed.confidence = Number(
          Math.min(0.99, (existingBySeed.confidence + cand.confidence) / 2 + 0.04).toFixed(3)
        );
        existingBySeed.version += 1;
        existingBySeed.updatedAt = new Date().toISOString();
        existingBySeed.lineage.push({
          version: existingBySeed.version,
          timestamp: existingBySeed.updatedAt,
          reason: `Reinforced by ${cand.evidenceCount} new observations`,
          evidenceSampleCount: cand.evidenceCount,
        });
        this.hypergraph.upsertRule(existingBySeed);
        rulesUpdated.push(existingBySeed);
      } else {
        const morphology = analyzeMorphology(cand.name, 'bu-14', ['is', 'ik']);
        const now = new Date().toISOString();
        const ruleId = `rule-${sha256Short(cand.idSeed, 10)}`;

        const node = this.hypergraph.registerConstituent({
          name: cand.name,
          identity: {
            intrinsicKind: 'rule',
            rootSignature: cand.idSeed,
            baseTypeSignature: { input: 'observation-record', output: 'normalized-record' },
          },
          locus: 'bu-law',
          extensions: ['is', 'ik'],
          executable: true,
          properties: {
            antecedent: cand.antecedentDescription,
            consequentKind: cand.consequentKind,
            confidence: cand.confidence,
            predicateJs: cand.predicateJs,
            transformJs: cand.transformJs,
          },
        });

        const rule: SymbolicRule = {
          id: ruleId,
          ontologicalAddress: node.ontologicalAddress,
          name: cand.name,
          morphology,
          antecedentDescription: cand.antecedentDescription,
          antecedentConditions: cand.antecedentConditions,
          consequentKind: cand.consequentKind,
          consequentCode: cand.consequentCode,
          evidenceCount: cand.evidenceCount,
          contradictionsResolved: contradicting ? 1 : 0,
          confidence: cand.confidence,
          active: true,
          version: 1,
          lineage: [
            {
              version: 1,
              timestamp: now,
              reason: `Induced deterministically from ${cand.evidenceCount} observations`,
              evidenceSampleCount: cand.evidenceCount,
            },
          ],
          createdAt: now,
          updatedAt: now,
        };

        this.hypergraph.upsertRule(rule);

        // Link rule to learned-rules.mjs constituent via rule-governance hyperedge
        const selfRuleNode = this.hypergraph
          .listNodes()
          .find((n) => n.properties.fileName === 'learned-rules.mjs');
        if (selfRuleNode) {
          this.hypergraph.registerHyperedge({
            name: `govern-${cand.name}`,
            kind: 'rule-governance',
            extension: 'is',
            roles: {
              law: [node.ontologicalAddress],
              executor: [selfRuleNode.ontologicalAddress],
            },
            provenance: `SymbolicRuleLearner:${rule.id}`,
          });
        }

        rulesCreated.push(rule);
      }
    }

    await this.compileRulesToSelfLogic();

    // Execute newly compiled live learned-rules.mjs on the observation batch
    const liveRulesMod = await this.selfLogic.loadLiveModule<{
      applyLearnedRules: (rec: Record<string, unknown>) => Record<string, unknown>;
    }>('learned-rules.mjs');
    const transformedSamples = observations.slice(0, 8).map((obs) => liveRulesMod.applyLearnedRules(obs));

    this.hypergraph.recordEvent({
      cyclePhase: 'Learn',
      kind: 'learn',
      summary: `Analyzed ${observations.length} observations; induced ${rulesCreated.length} new rule(s), updated ${rulesUpdated.length}`,
      addresses: [...rulesCreated.map((r) => r.ontologicalAddress), ...rulesUpdated.map((r) => r.ontologicalAddress)],
      success: true,
    });

    return {
      observationsAnalyzed: observations.length,
      patternsDiscovered,
      rulesCreated,
      rulesUpdated,
      contradictionsResolved,
      transformedSamples,
    };
  }

  private inducePatterns(observations: Array<Record<string, unknown>>): CandidatePattern[] {
    const patterns: CandidatePattern[] = [];
    const allKeys = Array.from(new Set(observations.flatMap((o) => Object.keys(o))));

    // 1. Detect *_cents fields -> derive normalized *_dollars field deterministically
    for (const key of allKeys) {
      if (key.endsWith('_cents')) {
        const matches = observations.filter(
          (o) => typeof o[key] === 'number' && Number.isFinite(o[key] as number)
        );
        if (matches.length >= Math.max(2, Math.ceil(observations.length * 0.5))) {
          const targetKey = key.replace(/_cents$/, '_dollars');
          patterns.push({
            idSeed: `cents-to-dollars:${key}`,
            name: `normalize-${key.replace(/_/g, '-')}`,
            antecedentDescription: `Record has finite numeric field '${key}' without '${targetKey}'`,
            antecedentConditions: [
              { field: key, operator: 'type', value: 'number' },
            ],
            consequentKind: 'normalize',
            consequentCode: `rec.${targetKey} = Number((rec.${key} / 100).toFixed(2))`,
            predicateJs: `(r) => typeof r[${JSON.stringify(key)}] === 'number' && Number.isFinite(r[${JSON.stringify(key)}])`,
            transformJs: `(r) => ({ ...r, [${JSON.stringify(targetKey)}]: Number((r[${JSON.stringify(key)}] / 100).toFixed(2)) })`,
            evidenceCount: matches.length,
            confidence: Number((matches.length / observations.length).toFixed(3)),
          });
        }
      }
    }

    // 2. Detect stringified numbers (e.g. "42.5") -> coerce to finite numeric field
    for (const key of allKeys) {
      const numericStrings = observations.filter(
        (o) =>
          typeof o[key] === 'string' &&
          (o[key] as string).trim() !== '' &&
          Number.isFinite(Number(o[key]))
      );
      if (numericStrings.length >= Math.max(2, Math.ceil(observations.length * 0.5))) {
        patterns.push({
          idSeed: `coerce-numeric:${key}`,
          name: `coerce-numeric-${key.replace(/_/g, '-')}`,
          antecedentDescription: `Field '${key}' arrives as numeric string`,
          antecedentConditions: [{ field: key, operator: 'type', value: 'string' }],
          consequentKind: 'normalize',
          consequentCode: `rec.${key} = Number(rec.${key})`,
          predicateJs: `(r) => typeof r[${JSON.stringify(key)}] === 'string' && r[${JSON.stringify(key)}].trim() !== '' && Number.isFinite(Number(r[${JSON.stringify(key)}]))`,
          transformJs: `(r) => ({ ...r, [${JSON.stringify(key)}]: Number(r[${JSON.stringify(key)}]) })`,
          evidenceCount: numericStrings.length,
          confidence: Number((numericStrings.length / observations.length).toFixed(3)),
        });
      }
    }

    // 3. Detect snake_case keys -> canonical camelCase alias projection
    const snakeKeys = allKeys.filter((k) => /^[a-z0-9]+_[a-z0-9_]+$/.test(k) && !k.endsWith('_cents'));
    for (const key of snakeKeys) {
      const camel = key.replace(/_([a-z0-9])/g, (_, ch: string) => ch.toUpperCase());
      const matches = observations.filter((o) => key in o && !(camel in o));
      if (matches.length >= Math.max(2, Math.ceil(observations.length * 0.5))) {
        patterns.push({
          idSeed: `snake-to-camel:${key}`,
          name: `alias-${key.replace(/_/g, '-')}`,
          antecedentDescription: `Record uses snake_case '${key}' missing camelCase '${camel}'`,
          antecedentConditions: [{ field: key, operator: 'exists', value: true }],
          consequentKind: 'transform',
          consequentCode: `rec.${camel} = rec.${key}`,
          predicateJs: `(r) => ${JSON.stringify(key)} in r && !(${JSON.stringify(camel)} in r)`,
          transformJs: `(r) => ({ ...r, [${JSON.stringify(camel)}]: r[${JSON.stringify(key)}] })`,
          evidenceCount: matches.length,
          confidence: Number((matches.length / observations.length).toFixed(3)),
        });
      }
    }

    // 4. Detect numeric anomaly/threshold boundary (e.g. latency_ms, temperature, error_rate)
    for (const key of allKeys) {
      const nums = observations
        .map((o) => o[key])
        .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
      if (nums.length >= 3) {
        const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
        const max = Math.max(...nums);
        const min = Math.min(...nums);
        if (max > mean * 1.8 && max - min > 10) {
          const threshold = Number((mean * 1.5).toFixed(2));
          patterns.push({
            idSeed: `anomaly-threshold:${key}`,
            name: `guard-anomaly-${key.replace(/_/g, '-')}`,
            antecedentDescription: `Numeric '${key}' exceeds learned threshold ${threshold} (mean ${mean.toFixed(2)})`,
            antecedentConditions: [{ field: key, operator: 'gt', value: threshold }],
            consequentKind: 'classify',
            consequentCode: `rec.anomalyFlag = true; rec.anomalyField = '${key}'`,
            predicateJs: `(r) => typeof r[${JSON.stringify(key)}] === 'number' && r[${JSON.stringify(key)}] > ${threshold}`,
            transformJs: `(r) => ({ ...r, anomalyFlag: true, anomalyField: ${JSON.stringify(key)}, anomalyThreshold: ${threshold} })`,
            evidenceCount: nums.length,
            confidence: Number(Math.min(0.95, 0.65 + nums.length * 0.04).toFixed(3)),
          });
        }
      }
    }

    return patterns;
  }

  async compileRulesToSelfLogic(): Promise<void> {
    const activeRules = this.hypergraph.listRules().filter((r) => r.active);
    const ruleNodes = this.hypergraph.listNodes();

    const entries: string[] = [];
    for (const rule of activeRules) {
      const node = ruleNodes.find((n) => n.ontologicalAddress === rule.ontologicalAddress);
      const predicateJs =
        typeof node?.properties?.predicateJs === 'string'
          ? node.properties.predicateJs
          : '(r) => Boolean(r)';
      const transformJs =
        typeof node?.properties?.transformJs === 'string'
          ? node.properties.transformJs
          : '(r) => r';

      entries.push(`  {
    id: ${JSON.stringify(rule.id)},
    address: ${JSON.stringify(rule.ontologicalAddress)},
    name: ${JSON.stringify(rule.name)},
    version: ${rule.version},
    predicate: ${predicateJs},
    transform: ${transformJs},
  }`);
    }

    const files = this.selfLogic.listFiles();
    const currentFile = files.find((f) => f.fileName === 'learned-rules.mjs');
    const nextVersion = (currentFile?.version ?? 1) + 1;

    const moduleSource = `// Persistent Operational Logic: Compiled Symbolic Rules
// Automatically regenerated whenever new symbolic rules are verified and activated.
export const LOGIC_VERSION = ${nextVersion};

export const ACTIVE_RULES = [
${entries.join(',\n')}
];

export function applyLearnedRules(record) {
  if (!record || typeof record !== 'object') return record;
  let next = { ...record };
  for (const rule of ACTIVE_RULES) {
    try {
      if (rule.predicate(next)) {
        next = rule.transform(next);
      }
    } catch {
      // Isolated rule evaluation error leaves record intact
    }
  }
  return next;
}
`;

    await this.selfLogic.rewriteLogic({
      fileName: 'learned-rules.mjs',
      newContent: moduleSource,
      reason: `Compiled ${activeRules.length} active symbolic rule(s) into operational evaluator`,
      diffSummary: `Active rules: ${activeRules.map((r) => r.name).join(', ') || 'none'}`,
    });
  }
}
