import { decodeSignedZ10, encodeSignedZ10 } from './dimensional.ts';
import type { EpistemicClassification } from './donorAudit.ts';

export type SignedTemplateSlot = -4 | -3 | -2 | -1 | 0 | 1 | 2 | 3 | 4 | 5;

export interface CreisselsSlotSpec {
  slot: SignedTemplateSlot;
  name: string;
  roleDescription: string;
  crtPair: [number, number];
  ownerAnchoredCenter: string | null;
  passThrough: boolean;
  anchorStatus: EpistemicClassification;
}

export const CREISSELS_10_SLOT_TEMPLATE: readonly CreisselsSlotSpec[] = [
  {
    slot: -4,
    name: 'neg',
    roleDescription: 'Negation prefix (clause-initial polarity boundary)',
    crtPair: encodeSignedZ10(-4),
    ownerAnchoredCenter: 'Solar Plexus',
    passThrough: false,
    anchorStatus: 'candidate',
  },
  {
    slot: -3,
    name: 'subj',
    roleDescription: 'Subject index or class 15 infinitive (ku-)',
    crtPair: encodeSignedZ10(-3),
    ownerAnchoredCenter: null,
    passThrough: false,
    anchorStatus: 'accepted',
  },
  {
    slot: -2,
    name: 'tam',
    roleDescription: 'Tense-Aspect-Mood & polarity markers',
    crtPair: encodeSignedZ10(-2),
    ownerAnchoredCenter: null,
    passThrough: false,
    anchorStatus: 'accepted',
  },
  {
    slot: -1,
    name: 'obj-refl',
    roleDescription: 'Object index or reflexive marker (up to 3 affixes)',
    crtPair: encodeSignedZ10(-1),
    ownerAnchoredCenter: null,
    passThrough: false,
    anchorStatus: 'accepted',
  },
  {
    slot: 0,
    name: 'root',
    roleDescription: 'Extended lexical/computational root (NOT pass-through)',
    crtPair: encodeSignedZ10(0),
    ownerAnchoredCenter: 'Throat',
    passThrough: false,
    anchorStatus: 'candidate',
  },
  {
    slot: 1,
    name: 'ext',
    roleDescription: 'Valency extensions (causative, applicative, anticausative, reciprocal, reversive — order-dependent)',
    crtPair: encodeSignedZ10(1),
    ownerAnchoredCenter: null,
    passThrough: false,
    anchorStatus: 'accepted',
  },
  {
    slot: 2,
    name: 'perf',
    roleDescription: 'Perfect positive marker',
    crtPair: encodeSignedZ10(2),
    ownerAnchoredCenter: null,
    passThrough: false,
    anchorStatus: 'accepted',
  },
  {
    slot: 3,
    name: 'pass',
    roleDescription: 'Passive suffix',
    crtPair: encodeSignedZ10(3),
    ownerAnchoredCenter: null,
    passThrough: false,
    anchorStatus: 'accepted',
  },
  {
    slot: 4,
    name: 'fv',
    roleDescription: 'Obligatory final vowel (-a / -e)',
    crtPair: encodeSignedZ10(4),
    ownerAnchoredCenter: null,
    passThrough: false,
    anchorStatus: 'accepted',
  },
  {
    slot: 5,
    name: 'post-fv',
    roleDescription: 'Post-final clitic (plural imperative, relative, interrogative — pass-through)',
    crtPair: encodeSignedZ10(5),
    ownerAnchoredCenter: 'G Center',
    passThrough: true,
    anchorStatus: 'candidate',
  },
];

export interface CenterSlotAssignment {
  center: string;
  slot: SignedTemplateSlot | null;
  crtPair: [number, number] | null;
  passThrough: boolean;
  status: EpistemicClassification;
  note: string;
}

export const BODYGRAPH_CENTER_LEDGER: readonly CenterSlotAssignment[] = [
  {
    center: 'Solar Plexus',
    slot: -4,
    crtPair: encodeSignedZ10(-4),
    passThrough: false,
    status: 'candidate',
    note: 'Owner-assigned negation boundary (-4) -> CRT (1, 0).',
  },
  {
    center: 'Throat',
    slot: 0,
    crtPair: encodeSignedZ10(0),
    passThrough: false,
    status: 'candidate',
    note: 'Owner-assigned extended root (0) -> CRT (0, 0). Explicitly NOT pass-through.',
  },
  {
    center: 'G Center',
    slot: 5,
    crtPair: encodeSignedZ10(5),
    passThrough: true,
    status: 'candidate',
    note: 'Owner-assigned post-final pass-through (+5) -> CRT (0, 1).',
  },
  { center: 'Head', slot: null, crtPair: null, passThrough: false, status: 'unresolved', note: 'Unassigned — never fabricated.' },
  { center: 'Ajna', slot: null, crtPair: null, passThrough: false, status: 'unresolved', note: 'Unassigned — never fabricated.' },
  { center: 'Ego / Heart', slot: null, crtPair: null, passThrough: false, status: 'unresolved', note: 'Unassigned — never fabricated.' },
  { center: 'Sacral', slot: null, crtPair: null, passThrough: false, status: 'unresolved', note: 'Unassigned — never fabricated.' },
  { center: 'Spleen', slot: null, crtPair: null, passThrough: false, status: 'unresolved', note: 'Unassigned — never fabricated.' },
  { center: 'Root', slot: null, crtPair: null, passThrough: false, status: 'unresolved', note: 'Unassigned — never fabricated.' },
];

export type ValencyOperator = 'C' | 'R' | 'A' | 'S' | 'U';

export const VALENCY_EXTENSION_TABLE: Record<
  ValencyOperator,
  {
    code: ValencyOperator;
    name: string;
    morphs: string[];
    runyakitaraSurface: string;
    valencyDelta: number;
    semantics: string;
  }
> = {
  C: {
    code: 'C',
    name: 'Causative',
    morphs: ['is', 'es'],
    runyakitaraSurface: 'es/is',
    valencyDelta: 1,
    semantics: 'Introduces causer argument over inner predicate',
  },
  R: {
    code: 'R',
    name: 'Reciprocal',
    morphs: ['an'],
    runyakitaraSurface: 'an',
    valencyDelta: -1,
    semantics: 'Binds agent-patient symmetry over inner predicate',
  },
  A: {
    code: 'A',
    name: 'Applicative',
    morphs: ['il', 'el', 'ir'],
    runyakitaraSurface: 'ir',
    valencyDelta: 1,
    semantics: 'Promotes beneficiary/goal/instrument argument',
  },
  S: {
    code: 'S',
    name: 'Anticausative / Stative',
    morphs: ['ik', 'ek'],
    runyakitaraSurface: 'ek',
    valencyDelta: -1,
    semantics: 'Demotes external causer into patient state',
  },
  U: {
    code: 'U',
    name: 'Reversive',
    morphs: ['ul', 'ur'],
    runyakitaraSurface: 'ur',
    valencyDelta: 0,
    semantics: 'Reverts/undoes prior state transformation',
  },
};

export interface NonCommutativeCompositionResult {
  root: string;
  orderFirst: string;
  orderSecond: string;
  operatorsLeftToRight: ValencyOperator[];
  operatorsRightToLeft: ValencyOperator[];
  surfaceLeftToRight: string;
  surfaceRightToLeft: string;
  identical: boolean;
  semanticInterpretationLeftToRight: string;
  semanticInterpretationRightToLeft: string;
}

/**
 * Witness check for non-commutative Bantu valency extension composition:
 * R o C != C o R (e.g. Runyakitara reeb-es-an-a vs reeb-an-is-a).
 */
export function verifyNonCommutativeComposition(root = 'reeb'): NonCommutativeCompositionResult {
  const opMap: Record<ValencyOperator, (r: string) => string> = {
    C: (r) => `${r}is`,
    R: (r) => `${r}an`,
    A: (r) => `${r}ir`,
    S: (r) => `${r}ek`,
    U: (r) => `${r}ur`,
  };

  // Runyakitara vowel-harmony override for e/o mid vowels before -is -> -es
  const harmonizeC = (stem: string): string => (/^[a-z]*[eo][^aeiou]*$/i.test(stem) ? `${stem}-es` : `${stem}-is`);

  const cBeforeR = `${harmonizeC(root)}-an-a`; // R(C(root)) = C then R
  const rBeforeC = `${root}-an-is-a`; // C(R(root)) = R then C

  void opMap;
  return {
    root,
    orderFirst: 'R ∘ C (apply Causative first, then Reciprocal)',
    orderSecond: 'C ∘ R (apply Reciprocal first, then Causative)',
    operatorsLeftToRight: ['C', 'R'],
    operatorsRightToLeft: ['R', 'C'],
    surfaceLeftToRight: cBeforeR,
    surfaceRightToLeft: rBeforeC,
    identical: cBeforeR === rBeforeC,
    semanticInterpretationLeftToRight: 'Cause X and Y to act mutually toward each other (reeb-es-an-a: make each other see)',
    semanticInterpretationRightToLeft: 'Cause mutual-action event to occur by an external agent (reeb-an-is-a: make others see one another)',
  };
}

export interface InverseParseCandidate {
  candidateIndex: number;
  slots: Partial<Record<SignedTemplateSlot, string>>;
  extensionsOrder: string[];
  gloss: string;
  confidenceNote: string;
}

export interface AmbiguousMorphologyAnalysis {
  surfaceForm: string;
  ambiguous: boolean;
  candidateCount: number;
  candidates: InverseParseCandidate[];
  status: EpistemicClassification;
}

const PREFIX_RE = /^(ha|ga|sa)-?/i;
const SUBJ_RE = /^(ku|mu|ba|mi|ki|vi|bu|ri|a)-?/i;
const TAM_RE = /^(ta|na|tla|ka|a)-?/i;
const OBJ_RE = /^(i|ba|mo|le|se|di)-?/i;
const SUFFIX_TOKENS = ['is', 'es', 'an', 'il', 'el', 'ir', 'ik', 'ek', 'ul', 'ur', 'ilw', 'w', 'eng', 'a', 'e'] as const;

/**
 * Inverse morphological analyzer that explicitly preserves multiple valid parse candidates
 * when segmentation is ambiguous instead of silently collapsing to one guess.
 */
export function analyzeVerbInverseMultiCandidate(surfaceInput: string): AmbiguousMorphologyAnalysis {
  const clean = surfaceInput.trim().toLowerCase();
  const segments = clean.split(/[-:.]/).filter(Boolean);
  const candidates: InverseParseCandidate[] = [];

  if (segments.length >= 2) {
    // Segmented input: construct canonical parse + alternative pre-stem/post-stem boundary shifts if eligible
    const work = [...segments];
    const slots: Partial<Record<SignedTemplateSlot, string>> = {};

    if (work.length > 1 && /^(ha|ga|sa|neg)$/.test(work[0])) {
      slots[-4] = work.shift()!;
    }
    if (work.length > 1 && /^(ku|mu|ba|mi|ki|vi|bu|o|ke)$/.test(work[0])) {
      slots[-3] = work.shift()!;
    }
    if (work.length > 1 && /^(ta|tla|na|a|perf)$/.test(work[0])) {
      slots[-2] = work.shift()!;
    }
    if (work.length > 1 && /^(i|refl|mo|ba|se|di)$/.test(work[0])) {
      slots[-1] = work.shift()!;
    }

    let postFinal: string | undefined;
    if (work.length > 1 && /^(eng|ng|cl|post)$/.test(work[work.length - 1])) {
      postFinal = work.pop()!;
      slots[5] = postFinal;
    }

    let finalVowel: string | undefined;
    if (work.length > 1 && /^(a|e|i)$/.test(work[work.length - 1])) {
      finalVowel = work.pop()!;
      slots[4] = finalVowel;
    }

    const passive: string[] = [];
    if (work.length > 1 && /^(w|iw|ilw)$/.test(work[work.length - 1])) {
      passive.unshift(work.pop()!);
      slots[3] = passive[0];
    }

    const perfect: string[] = [];
    if (work.length > 1 && /^(ile|ele|perf)$/.test(work[work.length - 1])) {
      perfect.unshift(work.pop()!);
      slots[2] = perfect[0];
    }

    const exts: string[] = [];
    while (work.length > 1 && SUFFIX_TOKENS.includes(work[work.length - 1] as (typeof SUFFIX_TOKENS)[number])) {
      exts.unshift(work.pop()!);
    }
    if (exts.length > 0) {
      slots[1] = exts.join('-');
    }
    slots[0] = work.join('-') || clean;

    candidates.push({
      candidateIndex: 0,
      slots,
      extensionsOrder: exts,
      gloss: `Segmented parse: root='${slots[0]}' exts=[${exts.join(', ')}]`,
      confidenceNote: 'Direct morpheme boundary segmentation',
    });

    // Ambiguity check: e.g., final vowel + clitic or doubled stem suffix re-analysis
    if (exts.length >= 2 || (slots[-1] && slots[-2])) {
      const altSlots: Partial<Record<SignedTemplateSlot, string>> = { ...slots };
      const altExts = [...exts];
      if (exts.length >= 2) {
        const absorbed = altExts.shift()!;
        altSlots[0] = `${slots[0]}-${absorbed}`;
        altSlots[1] = altExts.join('-');
        candidates.push({
          candidateIndex: 1,
          slots: altSlots,
          extensionsOrder: altExts,
          gloss: `Lexicalized-stem interpretation: extended root='${altSlots[0]}'`,
          confidenceNote: 'Preserved alternative lexicalized slot-0 parse',
        });
      } else if (slots[-1]) {
        altSlots[-2] = `${slots[-2] ? `${slots[-2]}-` : ''}${slots[-1]}`;
        delete altSlots[-1];
        candidates.push({
          candidateIndex: 1,
          slots: altSlots,
          extensionsOrder: exts,
          gloss: `TAM-fused prefix boundary at slot -2 ('${altSlots[-2]}')`,
          confidenceNote: 'Preserved alternative pre-stem prefix boundary',
        });
      }
    }
  } else {
    // Unsegmented surface word: enumerate genuine prefix/suffix ambiguities
    const raw = clean.replace(/[^a-z]/g, '');
    let remaining = raw;
    const baseSlots: Partial<Record<SignedTemplateSlot, string>> = {};

    const negM = PREFIX_RE.exec(remaining);
    if (negM && remaining.length > negM[1].length + 3) {
      baseSlots[-4] = negM[1];
      remaining = remaining.slice(negM[1].length);
    }
    const subjM = SUBJ_RE.exec(remaining);
    if (subjM && remaining.length > subjM[1].length + 2) {
      baseSlots[-3] = subjM[1];
      remaining = remaining.slice(subjM[1].length);
    }
    const tamM = TAM_RE.exec(remaining);
    if (tamM && remaining.length > tamM[1].length + 2) {
      baseSlots[-2] = tamM[1];
      remaining = remaining.slice(tamM[1].length);
    }
    const objM = OBJ_RE.exec(remaining);
    if (objM && remaining.length > objM[1].length + 2) {
      baseSlots[-1] = objM[1];
      remaining = remaining.slice(objM[1].length);
    }

    let fv = '';
    if (remaining.length > 2 && /[ae]$/.test(remaining)) {
      fv = remaining.slice(-1);
      remaining = remaining.slice(0, -1);
      baseSlots[4] = fv;
    }

    const foundExts: string[] = [];
    let stem = remaining;
    for (const ext of ['is', 'es', 'an', 'il', 'ir', 'ik', 'ul']) {
      if (stem.length > ext.length + 2 && stem.endsWith(ext)) {
        foundExts.unshift(ext);
        stem = stem.slice(0, -ext.length);
      }
    }
    baseSlots[0] = stem;
    if (foundExts.length > 0) baseSlots[1] = foundExts.join('-');

    candidates.push({
      candidateIndex: 0,
      slots: baseSlots,
      extensionsOrder: foundExts,
      gloss: `Primary decomposition: root='${stem}' + [${foundExts.join(', ')}]`,
      confidenceNote: 'Maximal productive affix peel',
    });

    // Alternate parse treating apparent affix or prefix as part of lexical stem
    if (foundExts.length > 0 || baseSlots[-1] || baseSlots[-3]) {
      const altSlots: Partial<Record<SignedTemplateSlot, string>> = {
        ...baseSlots,
        0: remaining,
      };
      delete altSlots[1];
      candidates.push({
        candidateIndex: 1,
        slots: altSlots,
        extensionsOrder: [],
        gloss: `Co-lexicalized root parse: root='${remaining}' (affixes retained inside stem)`,
        confidenceNote: 'Unsegmented inverse ambiguity candidate retained',
      });
    }
  }

  return {
    surfaceForm: surfaceInput,
    ambiguous: candidates.length > 1,
    candidateCount: candidates.length,
    candidates,
    status: candidates.length > 1 ? 'candidate' : 'accepted',
  };
}

export function buildSignedTemplateSummary(slot: SignedTemplateSlot) {
  const spec = CREISSELS_10_SLOT_TEMPLATE.find((s) => s.slot === slot)!;
  const [r, b] = encodeSignedZ10(slot);
  const decoded = decodeSignedZ10(r, b);
  return {
    ...spec,
    crtEncoded: [r, b],
    crtRoundTripSlot: decoded,
    roundTripValid: decoded === slot,
  };
}

export interface ConstituentMorphologyProfile {
  constituentName: string;
  creisselsSlots: Partial<Record<SignedTemplateSlot, string>>;
  activeAnchorSlot: SignedTemplateSlot;
  crtPair: [number, number];
  ownerCenterAnchor: string | null;
  valencyChain: ValencyOperator[];
  nonCommutativeScopeKey: string;
  nounClassConcord: string;
  concordanceValid: boolean;
  notes: string[];
}

/**
 * Host-level native Bantu morphological analysis for computational constituents
 * during ingestion, registration, placement, and assembly.
 * Preserves Creissels (2019) slot structure (-4..+5), Katushemererwe (2013)
 * non-commutative valency scope (R∘C ≠ C∘R), and owner-assigned center anchors ONLY
 * (Solar Plexus -4, Throat 0 NOT pass-through, G Center +5 pass-through).
 */
export function analyzeConstituentMorphology(input: {
  name: string;
  exports?: string[];
  dependencies?: string[];
  extensions?: string[];
  status?: string;
  nounClass?: string;
}): ConstituentMorphologyProfile {
  const slots: Partial<Record<SignedTemplateSlot, string>> = {};
  const valencyChain: ValencyOperator[] = [];
  const notes: string[] = [];

  const cleanRoot = input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'root';
  slots[0] = cleanRoot;
  slots[4] = 'a';

  if (input.status === 'failed' || input.status === 'unresolved') {
    slots[-4] = 'ha-neg';
    notes.push('Negation/boundary slot (-4) occupied because constituent is unresolved or failed verification.');
  }

  const nounClass = input.nounClass || ((input.exports?.length ?? 0) > 1 ? 'vi-8' : 'ki-7');
  slots[-3] = nounClass;

  if ((input.dependencies?.length ?? 0) > 0) {
    slots[-1] = `obj:${input.dependencies!.slice(0, 3).join(',')}`;
  }

  const extSource = [...(input.extensions ?? [])];
  const exportText = (input.exports ?? []).join(' ').toLowerCase();
  if (extSource.includes('is') || /compute|process|price|transform|execute|build/.test(exportText)) {
    valencyChain.push('C');
  }
  if (extSource.includes('il') || /route|target|apply|filter|match/.test(exportText)) {
    valencyChain.push('A');
  }
  if (extSource.includes('an') || /compose|merge|bridge|sync|mesh|compare/.test(exportText)) {
    valencyChain.push('R');
  }
  if (extSource.includes('ik') || /validate|verify|check|inspect|test/.test(exportText)) {
    valencyChain.push('S');
  }
  if (extSource.includes('ul') || /rollback|unload|revert|reconstruct|reset/.test(exportText)) {
    valencyChain.push('U');
  }

  if (valencyChain.length > 0) {
    slots[1] = valencyChain.map((op) => VALENCY_EXTENSION_TABLE[op].morphs[0]).join('-');
  }
  if (input.status === 'mounted' || input.status === 'active') {
    slots[2] = 'perf-verified';
    slots[5] = 'post-fv:mounted';
  }

  const activeAnchorSlot: SignedTemplateSlot =
    slots[-4] ? -4 : slots[5] ? 5 : 0;
  const anchorSpec = CREISSELS_10_SLOT_TEMPLATE.find((s) => s.slot === activeAnchorSlot)!;

  return {
    constituentName: input.name,
    creisselsSlots: slots,
    activeAnchorSlot,
    crtPair: anchorSpec.crtPair,
    ownerCenterAnchor: anchorSpec.ownerAnchoredCenter,
    valencyChain,
    nonCommutativeScopeKey: `${cleanRoot}::${valencyChain.join('∘') || 'BASE'}`,
    nounClassConcord: nounClass,
    concordanceValid: !slots[-4],
    notes,
  };
}

/**
 * Checks ordered morphological concordance and non-commutative valency compatibility
 * across constituents prior to Auto Assembler composite mounting.
 */
export function checkMorphologicalCompositionCompatibility(
  profiles: ConstituentMorphologyProfile[]
): {
  compatible: boolean;
  orderedValencyFormula: string;
  reorderedWouldDiffer: boolean;
  diagnostics: string[];
} {
  const diagnostics: string[] = [];
  if (profiles.length === 0) {
    return {
      compatible: false,
      orderedValencyFormula: 'EMPTY',
      reorderedWouldDiffer: false,
      diagnostics: ['Cannot assemble an empty morphological constituent list.'],
    };
  }

  for (const p of profiles) {
    if (!p.concordanceValid || p.creisselsSlots[-4]) {
      diagnostics.push(
        `Constituent '${p.constituentName}' occupies negation/unresolved slot (-4) and cannot compose without repair.`
      );
    }
  }

  const flattenedChain = profiles.flatMap((p) => p.valencyChain);
  const orderedValencyFormula =
    flattenedChain.length > 0 ? flattenedChain.join(' ∘ ') : 'ROOT-ONLY';
  const hasC = flattenedChain.includes('C');
  const hasR = flattenedChain.includes('R');
  const reorderedWouldDiffer = hasC && hasR;

  if (reorderedWouldDiffer) {
    diagnostics.push(
      `Order-dependent valency scope detected (${orderedValencyFormula}): causative (C) and reciprocal (R) do not commute (R∘C ≠ C∘R); execution sequence locked verbatim.`
    );
  }

  return {
    compatible: diagnostics.every((d) => !d.includes('cannot compose')),
    orderedValencyFormula,
    reorderedWouldDiffer,
    diagnostics,
  };
}

