import type {
  BantuExtension,
  BantuNounClass,
  MorphologicalSignature,
  SemanticSpaceLocus,
} from '../../src/types/runtime.ts';
import { sha256Short } from './storage.ts';

export const BANTU_CLASS_SPEC: Record<
  BantuNounClass,
  { prefix: string; domain: string; defaultLocus: SemanticSpaceLocus; valencyBase: number }
> = {
  'mu-1': { prefix: 'mu', domain: 'agentive-service', defaultLocus: 'pa-mount', valencyBase: 2 },
  'ba-2': { prefix: 'ba', domain: 'multi-agent-ensemble', defaultLocus: 'pa-mount', valencyBase: 3 },
  'mu-3': { prefix: 'mu', domain: 'data-pipeline', defaultLocus: 'ku-flow', valencyBase: 2 },
  'mi-4': { prefix: 'mi', domain: 'hypergraph-mesh', defaultLocus: 'ku-flow', valencyBase: 4 },
  'ki-7': { prefix: 'ki', domain: 'executable-tool', defaultLocus: 'ki-bench', valencyBase: 1 },
  'vi-8': { prefix: 'vi', domain: 'module-toolkit', defaultLocus: 'mu-scope', valencyBase: 2 },
  'bu-14': { prefix: 'bu', domain: 'symbolic-rule', defaultLocus: 'bu-law', valencyBase: 2 },
  'ku-15': { prefix: 'ku', domain: 'computational-process', defaultLocus: 'ku-flow', valencyBase: 2 },
  'pa-16': { prefix: 'pa', domain: 'endpoint-locus', defaultLocus: 'pa-mount', valencyBase: 1 },
  'ku-17': { prefix: 'ku', domain: 'routing-trajectory', defaultLocus: 'ku-flow', valencyBase: 2 },
  'mu-18': { prefix: 'mu', domain: 'isolated-context', defaultLocus: 'mu-scope', valencyBase: 1 },
};

const EXTENSION_VALENCY_DELTA: Record<BantuExtension, number> = {
  a: 0,
  is: 1,
  ik: 0,
  an: 1,
  ul: 0,
  il: 1,
};

export interface ParsedOntologicalAddress {
  raw: string;
  locus: SemanticSpaceLocus;
  classPrefix: string;
  root: string;
  extensions: BantuExtension[];
  epoch: number;
  lineageHash: string;
}

export function normalizeRootStem(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned.slice(0, 32) || 'tala';
}

export function inferNounClassFromKind(
  kind: 'primitive' | 'module' | 'rule' | 'service' | 'ingested' | 'composite' | 'goal',
  multiPart = false
): BantuNounClass {
  switch (kind) {
    case 'primitive':
    case 'module':
      return multiPart ? 'vi-8' : 'ki-7';
    case 'rule':
      return 'bu-14';
    case 'service':
      return 'mu-1';
    case 'composite':
      return 'ba-2';
    case 'ingested':
      return 'vi-8';
    case 'goal':
      return 'ku-15';
  }
}

export function inferExtensionsFromSemantics(tokens: string[]): BantuExtension[] {
  const joined = tokens.join(' ').toLowerCase();
  const exts: BantuExtension[] = [];
  if (/(build|compile|synth|create|generate|transform|execute|normalize|score)/.test(joined)) {
    exts.push('is');
  }
  if (/(test|valid|verify|mount|check|assert|schema)/.test(joined)) {
    exts.push('ik');
  }
  if (/(compose|bind|route|merge|aggregate|join|pipeline|chain)/.test(joined)) {
    exts.push('an');
  }
  if (/(repair|rollback|recover|revert|fix|undo|decompose)/.test(joined)) {
    exts.push('ul');
  }
  if (/(goal|target|plan|apply|direct|ingest)/.test(joined)) {
    exts.push('il');
  }
  if (exts.length === 0) {
    exts.push('a');
  }
  return Array.from(new Set(exts));
}

export function analyzeMorphology(
  name: string,
  nounClass: BantuNounClass,
  extensions?: BantuExtension[]
): MorphologicalSignature {
  const spec = BANTU_CLASS_SPEC[nounClass];
  const root = normalizeRootStem(name);
  const resolvedExtensions =
    extensions && extensions.length > 0 ? extensions : inferExtensionsFromSemantics([name]);
  const extSuffix = resolvedExtensions.join('-');
  const valency =
    spec.valencyBase +
    resolvedExtensions.reduce((acc, ext) => acc + EXTENSION_VALENCY_DELTA[ext], 0);

  return {
    nounClass,
    classPrefix: spec.prefix,
    root,
    extensions: resolvedExtensions,
    surfaceForm: `${spec.prefix}-${root}.${extSuffix}`,
    semanticDomain: spec.domain,
    valency,
  };
}

export function buildOntologicalAddress(params: {
  locus?: SemanticSpaceLocus;
  morphology: MorphologicalSignature;
  epoch: number;
  lineageSeed: string;
}): string {
  const locus = params.locus ?? BANTU_CLASS_SPEC[params.morphology.nounClass].defaultLocus;
  const extStr = params.morphology.extensions.join('-');
  const epochStr = `e${String(params.epoch).padStart(2, '0')}`;
  const hash = sha256Short(
    `${locus}:${params.morphology.classPrefix}:${params.morphology.root}:${extStr}:${params.lineageSeed}`,
    6
  );
  return `sst://${locus}/${params.morphology.classPrefix}:${params.morphology.root}.${extStr}/${epochStr}@${hash}`;
}

export function parseOntologicalAddress(address: string): ParsedOntologicalAddress | null {
  const match = /^sst:\/\/([a-z0-9-]+)\/([a-z]+):([a-z0-9-]+)\.([a-z-]+)\/e(\d+)@([a-f0-9]+)$/i.exec(
    address.trim()
  );
  if (!match) return null;
  const [, locusRaw, classPrefix, root, extRaw, epochRaw, lineageHash] = match;
  const validLoci: SemanticSpaceLocus[] = ['pa-mount', 'ku-flow', 'mu-scope', 'bu-law', 'ki-bench'];
  const locus: SemanticSpaceLocus = validLoci.includes(locusRaw as SemanticSpaceLocus)
    ? (locusRaw as SemanticSpaceLocus)
    : 'ki-bench';
  const extensions = extRaw
    .split('-')
    .filter((e): e is BantuExtension => ['a', 'is', 'ik', 'an', 'ul', 'il'].includes(e));

  return {
    raw: address.trim(),
    locus,
    classPrefix,
    root,
    extensions: extensions.length > 0 ? extensions : ['a'],
    epoch: Number.parseInt(epochRaw, 10) || 1,
    lineageHash,
  };
}

export function scoreMorphologicalAffinity(
  candidate: MorphologicalSignature,
  targetTokens: string[],
  targetExtension?: BantuExtension
): number {
  let score = 0;
  const candidateTokens = candidate.root.split('-');
  for (const token of targetTokens) {
    const clean = token.toLowerCase().trim();
    if (!clean) continue;
    if (candidate.root === clean) score += 10;
    else if (candidateTokens.includes(clean)) score += 6;
    else if (candidate.root.includes(clean) || clean.includes(candidate.root)) score += 3;
  }
  if (targetExtension && candidate.extensions.includes(targetExtension)) {
    score += 4;
  }
  return score;
}
