// Tailors a delivered app to its recipient. Everything comes from the recipient's calculated profile
// and the existing guidance tables in src/lib/humanDesignCultivation.ts — nothing is invented here.
//  * window.AUTOMIND_RESONANCE: the person's resonance context, readable by the app's own code
import {
  getAuthorityGuide,
  getCenterGuidance,
  getProfileGuide,
  getTypeGuide,
} from '../../src/lib/humanDesignCultivation.ts';
import type { CalculatedPersonalProfile } from '../resonance-network/nodeRuntimeBridge.ts';

export interface ResonanceContext {
  name: string;
  type: string;
  strategy: string;
  authority: string;
  profile: string;
  definedCenters: string[];
  openCenters: string[];
  activeGates: number[];
  liveSunGate: number | null;
  composition: { slug: string; dimension: string } | null;
  guidance: {
    strategy: string;
    signature: string;
    notSelf: string;
    decide: string;
    warningSignal: string;
    profileArchetype: string | null;
    openCenterLessons: Array<{ center: string; lesson: string }>;
  };
}

export function buildResonanceContext(
  profile: CalculatedPersonalProfile,
  liveSunGate: number | null,
  composition: { slug: string; dimension: string } | null
): ResonanceContext {
  const hd = profile.humanDesign;
  const typeGuide = getTypeGuide(hd.type);
  const authorityGuide = getAuthorityGuide(hd.authority);
  const profileGuide = getProfileGuide(hd.profile);
  const centers = Object.values(hd.centers ?? {});
  const openCenters = centers.filter((c) => !c.defined).map((c) => c.name);
  return {
    name: profile.name,
    type: hd.type,
    strategy: hd.strategy,
    authority: hd.authority,
    profile: hd.profile,
    definedCenters: centers.filter((c) => c.defined).map((c) => c.name),
    openCenters,
    activeGates: hd.activeGates ?? [],
    liveSunGate,
    composition,
    guidance: {
      strategy: typeGuide.strategy,
      signature: typeGuide.signature,
      notSelf: typeGuide.notSelf,
      decide: authorityGuide.howToDecide,
      warningSignal: authorityGuide.warningSignal,
      profileArchetype: profileGuide ? `${profileGuide.profile} ${profileGuide.archetype}` : null,
      openCenterLessons: openCenters.slice(0, 3).map((c) => {
        const meta = getCenterGuidance(c);
        return { center: meta.name, lesson: meta.undefinedLesson };
      }),
    },
  };
}

/** Puts the person's resonance context inside the app as data its code can use. No text panel. */
export function tailorHtml(html: string, ctx: ResonanceContext): string {
  const json = JSON.stringify(ctx).replace(/</g, '\\u003c');
  const headScript = `<script id="automind-resonance">window.AUTOMIND_RESONANCE = ${json};</script>`;
  return html.includes('</head>') ? html.replace('</head>', `${headScript}\n</head>`) : headScript + html;
}
