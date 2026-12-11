import fs from 'node:fs';
import path from 'node:path';

export type EpistemicClassification = 'accepted' | 'candidate' | 'unresolved';

export interface DonorRepoAuditEntry {
  repo: string;
  url: string;
  commitSha: string;
  commitDate: string;
  license: string;
  disposition: 'adopted-patterns' | 'structural-reference' | 'quarantined-no-llm';
  usableParts: string[];
  rejectedParts: string[];
  memoryRisk: string;
}

export interface EpistemicLawEntry {
  id: string;
  title: string;
  classification: EpistemicClassification;
  basis: string;
  constraintNote: string;
}

export const PUBLIC_DONOR_AUDIT: DonorRepoAuditEntry[] = [
  {
    repo: 'justappgrabbin/Generative-address-system',
    url: 'https://github.com/justappgrabbin/Generative-address-system',
    commitSha: 'ce1704d5d53d5729b499463f7eeaf5dcd5091550',
    commitDate: '2026-12-08',
    license: 'Unlicensed / Owner-Authored',
    disposition: 'adopted-patterns',
    usableParts: [
      'authorities/execution-spine/src/pure-synthia/state-space/addressing.js (DMS arc-second codec & KING_WEN_TO_FUXI_DECIMAL)',
      'authorities/execution-spine/src/pure-synthia/state-space/dimension-canon.js (GGM chains & Space role conflict)',
      'authorities/execution-spine/src/pure-synthia/state-space/generative-grammar.js (12-slot canon sentence grammar)',
      'authorities/execution-spine/src/pure-synthia/state-space/mesh-state-space.js (5×64 mesh state space)',
      'authorities/execution-spine/src/pure-synthia/merged/kingwen.js (64 hexagram names & Fu Xi dual bijection)',
      'authorities/execution-spine/src/pure-synthia/engine/v2/phase_space_engine.js (Space(Design(Being(Evolution(Movement(state))))))',
      'authorities/execution-spine/src/pure-synthia/engine/v2/coordinate_engine.js (BigInt multi-radix coordinate engine)',
      'authorities/execution-spine/src/pure-synthia/engine/canon-registry.js (non-overwriting conflict log)',
      'authorities/execution-spine/src/pure-synthia/state-space/lexicon.js (16 tool-call parser seeds; seed-only non-authoritative)',
      'docs/SWARM-STATE-SPACE-INTEGRATION.md (69,120 lazy BigInt boundary & integrity rules)',
    ],
    rejectedParts: [
      'vendor/cynthia-original archive UI shells & Electron/Godot zip payloads (godot-quickjs-master.zip)',
    ],
    memoryRisk: 'Low when selectively adapting pure ESM core without vendor archives (~<4 MB heap).',
  },
  {
    repo: 'justappgrabbin/Resonance-Network',
    url: 'https://github.com/justappgrabbin/Resonance-Network',
    commitSha: 'db3cb09e597f0383c731d6300c91886af2b10ba3',
    commitDate: '2026-12-06',
    license: 'Owner-Authored',
    disposition: 'adopted-patterns',
    usableParts: [
      'Core/AstroEngine.js (Tropical / Sidereal Lahiri / Draconic longitudes, 12 Whole-Sign houses, orbital anomaly)',
      'Core/HumanDesignEngine.js (GATE_SEQUENCE 64-wheel mapping, 36 channels, 9 centers, 88° Design solar arc)',
      'Core/ConsciousnessEngine.js (64-gate resonance waveform, electromagnetic channels, coherence scoring)',
      'Core/LabEngine.js (Transit window evaluation & empirical observation tracking)',
    ],
    rejectedParts: [
      'Core/ProfileStore.js (expo-file-system mobile wrapper replaced by server Linux store + Firestore sync)',
    ],
    memoryRisk: 'Low pure math (<2 MB heap).',
  },
  {
    repo: 'justappgrabbin/SynthAIAutomind',
    url: 'https://github.com/justappgrabbin/SynthAIAutomind',
    commitSha: '0902280037150b7647518b0d6044f62241ed2fa9',
    commitDate: '2026-12-09',
    license: 'Owner-Authored',
    disposition: 'structural-reference',
    usableParts: [
      'Primary host integration contract pairing AutoMind OS resident shell with nested views',
    ],
    rejectedParts: [
      'Any non-native LLM cloud fallback paths',
    ],
    memoryRisk: 'Low reference baseline.',
  },
  {
    repo: 'justappgrabbin/Semantic-state-space',
    url: 'https://github.com/justappgrabbin/Semantic-state-space',
    commitSha: '7afb98f1cefb87177dce31768059a3f784fa4395',
    commitDate: '2026-12-03',
    license: 'Owner-Authored',
    disposition: 'structural-reference',
    usableParts: [
      'src/engine/math5d.ts (5D Penteract 32-vertex/80-edge geometry, spacetimeIntervalSq)',
    ],
    rejectedParts: [
      'Standalone React UI shell replaced by unified AutoMind host workspace',
    ],
    memoryRisk: 'Low pure math (<1 MB).',
  },
  {
    repo: 'justappgrabbin/Automind-',
    url: 'https://github.com/justappgrabbin/Automind-',
    commitSha: '87d33f8b086b2a63364480258a36e6ec7bfcf7af',
    commitDate: '2026-12-08',
    license: 'Owner-Authored',
    disposition: 'structural-reference',
    usableParts: [
      'server/vmEngine.ts (256 MiB quota pattern, confined VM root accounting)',
    ],
    rejectedParts: [
      'server/aiRouter.ts (@google/genai LLM routing) & heavy v86 client emulator (exceeds tight 256 MB footprint budget)',
    ],
    memoryRisk: 'High if v86 or @google/genai active server-side; excluded from native runtime.',
  },
  {
    repo: 'justappgrabbin/automind-resonance-network',
    url: 'https://github.com/justappgrabbin/automind-resonance-network',
    commitSha: 'b0b659b754bce02b54b847674c556bd0ed9ea80f',
    commitDate: '2026-11-30',
    license: 'MIT',
    disposition: 'adopted-patterns',
    usableParts: [
      'Social resonance model & chart coupling concepts mapped deterministically into TypeScript',
    ],
    rejectedParts: [
      'Python model_gateway / local LLM runtime wrappers',
    ],
    memoryRisk: 'Zero overhead after pure TS porting.',
  },
  {
    repo: 'justappgrabbin/klein-agent',
    url: 'https://github.com/justappgrabbin/klein-agent',
    commitSha: '78ea0e28c70d7a5d4c288279025a493ceccbde5d',
    commitDate: '2026-11-05',
    license: 'Owner-Authored',
    disposition: 'structural-reference',
    usableParts: [
      'klein_tools_fixed/HD_CIRCUITRY_MODEL_BRIDGE.md & contact_model structural notes',
    ],
    rejectedParts: [
      'baseline/model.pt PyTorch checkpoint & tokenizer weights (exceeds 256 MB RAM & violates LLM-free rule)',
    ],
    memoryRisk: 'Critical if PyTorch weights loaded; excluded completely.',
  },
  {
    repo: 'justappgrabbin/Automind-POP',
    url: 'https://github.com/justappgrabbin/Automind-POP',
    commitSha: 'd4e7a3ed34ea65300ca279c8c7fdabbcb803bcaf',
    commitDate: '2026-11-27',
    license: 'Apache-2.0 vendor / mixed',
    disposition: 'quarantined-no-llm',
    usableParts: [
      'docs/INTEGRATION_PLAN.md architectural provenance notes',
    ],
    rejectedParts: [
      'vendor/automind Python OpenAI backend & all-MiniLM-L6-v2 sentence-transformer embeddings',
      'Large morphogenesis-research-images zips (662 MB repo size)',
    ],
    memoryRisk: 'Extreme (>600 MB); excluded from host.',
  },
];

export const EPISTEMIC_LAWS_LEDGER: EpistemicLawEntry[] = [
  {
    id: 'law-z10-crt',
    title: 'Signed 10-Slot Coordinate CRT Bijection (Z10 ≅ Z5 × Z2)',
    classification: 'accepted',
    basis: 'Exact arithmetic bijection on n ∈ [-4..+5]: encode(n)=(mod(n,5), mod(n,2)), decode(r,b)=mod(6r+5b+4,10)-4.',
    constraintNote: 'Verified exhaustively across all 10 signed positions and +5 parity complements.',
  },
  {
    id: 'law-5x5-ordered-pairs',
    title: 'Ordered 5×5 Dimension Intersection Preservation (outer, inner)',
    classification: 'accepted',
    basis: '25 ordered pairs retain both coordinates and derived modular shift d = mod(inner - outer, 5).',
    constraintNote: 'Pairs are never collapsed to d alone; distinct (0,1) vs (1,2) maintain separate identity.',
  },
  {
    id: 'law-6bit-xor',
    title: '6-Bit Reversible XOR Transformation Law (Z2^6)',
    classification: 'accepted',
    basis: 'Exhaustive recovery (a XOR b) XOR b = a across all 4,096 six-bit pairs.',
    constraintNote: 'Mathematically closed and lossless over 64 hexagram bitmasks.',
  },
  {
    id: 'law-gate16-provenance',
    title: 'Gate 16 Two-Bit Wheel Provenance (d + 2p)',
    classification: 'accepted',
    basis: 'Retains all 4 states (0=inactive, 1=Design-only, 2=Personality-only, 3=both) unlike d OR p.',
    constraintNote: 'Prevents conflating single-wheel definition with cross-wheel electromagnetic channels.',
  },
  {
    id: 'law-dms-wheel',
    title: '64-Gate DMS Arc-Second Wheel Identity (64 × 5°37′30″ = 360°)',
    classification: 'accepted',
    basis: '20,250″ per gate × 64 = 1,296,000″ = 360° exact closed circle; BigInt lazy addressing preserves >2^53 products.',
    constraintNote: 'Both 12-house (16,769,286,144,000,000n) and 8-house (11,179,524,096,000,000n) BigInt spaces remain exact.',
  },
  {
    id: 'law-noncommutative-bantu',
    title: 'Non-Commutative Bantu Valency Extension Ordering (R∘C ≠ C∘R)',
    classification: 'accepted',
    basis: 'Runyakitara witness: reeb-es-an-a (causative-before-reciprocal) ≠ reeb-an-is-a (reciprocal-before-causative).',
    constraintNote: 'Order-sensitive array preservation is mandatory in morphological templates.',
  },
  {
    id: 'law-sequential-vs-simultaneous',
    title: 'Boolean Sequential A,B Collapse vs Simultaneous Period-4 Orbit F',
    classification: 'accepted',
    basis: 'F(a,b)=(b,1-a) traverses 00→01→11→10→00 whereas sequential composition collapses onto diagonal.',
    constraintNote: 'Separates synchronous dual-wheel updates from sequential single-thread passes.',
  },
  {
    id: 'law-3-owner-anchors',
    title: 'Three Owner-Assigned BodyGraph Center Slots (-4, 0, +5)',
    classification: 'candidate',
    basis: 'Solar Plexus = -4 (negation), Throat = 0 (extended root, NOT pass-through), G Center = +5 (pass-through).',
    constraintNote: 'Working architectural mapping for the 3 anchored centers pending linguistic generalization.',
  },
  {
    id: 'law-design-relativity',
    title: 'Design Frame-Change Relative Transform T(a→b)(x) = mod(x + a - b, 5)',
    classification: 'candidate',
    basis: 'Satisfies T(a→a)=id, T(b→a) inverse, and T(b→c)∘T(a→b)=T(a→c) across all 125 triples.',
    constraintNote: 'Design/observer relativity candidate hypothesis; requires empirical validation beyond arithmetic.',
  },
  {
    id: 'law-resonance-time-gating',
    title: 'Resonance-Gated Application Access Separate from Identity Auth',
    classification: 'candidate',
    basis: 'Separates login identity (Google/Firebase) from planetary transit gate / field coherence windows for host applications.',
    constraintNote: 'Time-window gate thresholds remain tunable calibration parameters.',
  },
  {
    id: 'law-strict-5-base',
    title: 'Strict 5-Base Addressing (69,120 Single-Layer; 12-House & 8-House Chart Sides)',
    classification: 'accepted',
    basis: '5-base subdivision divides 93.75″ tone into 18.75″ (69,120 single-layer states; 13,974,405,120,000,000 12-house and 9,316,270,080,000,000 8-house full spine states). Gate span is 5°37′30″ while sign degree remains 0–29.',
    constraintNote: 'Six-base mode is retired and rejected by all active validators, defaults, settings, and address generators. Legacy Base-6 records remain read-only for historical audit.',
  },
  {
    id: 'law-space-role-conflict',
    title: 'Space Dimension Role Conflict (First-Class Perspective vs Emergent Condition)',
    classification: 'unresolved',
    basis: 'dimension-canon.js records Model A (Space as 5th first-class perspective) alongside Model B (emergent interplay of 4 fields).',
    constraintNote: 'Preserved in CanonRegistry without silent auto-selection.',
  },
  {
    id: 'law-bb-bantu-historical',
    title: 'Black Book ↔ Bantu Morphology Historical Convergence Thesis',
    classification: 'unresolved',
    basis: 'Research thesis pairing Ra Uru Hu dimensional structure with Creissels Setswana / Bantu morphology.',
    constraintNote: 'Host mathematical correctness is proven independently; historical/cosmological claim remains open research.',
  },
  {
    id: 'law-remaining-6-centers',
    title: 'Slot Assignments for Remaining 6 Centers (Head, Ajna, Ego, Sacral, Spleen, Root)',
    classification: 'unresolved',
    basis: 'Not yet empirically assigned within the -4..+5 verbal template.',
    constraintNote: 'Explicitly held null/unresolved—must never be guessed or hallucinated.',
  },
  {
    id: 'law-full-dimension-order',
    title: 'Universal Single Canonical Permutation Across All 5 Dimensions',
    classification: 'unresolved',
    basis: 'Perspective-dependent views exist (Movement, Being, Evolution, Design, Space) without settled universal linear ordering.',
    constraintNote: 'Each perspective preserves all 5 coordinates rather than forcing one arbitrary order.',
  },
];

export function verifyHostZeroLlmPurity(): {
  clean: boolean;
  scannedFiles: string[];
  violations: Array<{ file: string; match: string }>;
} {
  const dir = path.resolve(process.cwd(), 'server', 'symbolic');
  const files = fs.existsSync(dir)
    ? fs.readdirSync(dir).filter((f) => f.endsWith('.ts') || f.endsWith('.mjs'))
    : [];
  const forbidden = /@google\/genai|openai|anthropic|generateContent|GPT-|Claude/i;
  const scannedFiles: string[] = [];
  const violations: Array<{ file: string; match: string }> = [];

  for (const file of files) {
    const full = path.join(dir, file);
    const content = fs.readFileSync(full, 'utf8');
    const importLines = content
      .split('\n')
      .filter((line) => /^\s*(import|export|const|let|var|await)\b/.test(line) && !line.includes('forbidden'))
      .join('\n');
    const rel = `server/symbolic/${file}`;
    scannedFiles.push(rel);
    if (file !== 'donorAudit.ts' && file !== 'evolution.ts') {
      const m = forbidden.exec(importLines);
      if (m) {
        violations.push({ file: rel, match: m[0] });
      }
    }
  }

  return {
    clean: violations.length === 0,
    scannedFiles,
    violations,
  };
}
