// Tailors a delivered app to its recipient. Everything comes from the recipient's calculated profile
// and the existing guidance tables in src/lib/humanDesignCultivation.ts — nothing is invented here.
//  * window.AUTOMIND_RESONANCE: the person's resonance context, readable by the app's own code
//  * a small "For you" panel with the person's strategy / authority guidance for using the app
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

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function tailorHtml(html: string, ctx: ResonanceContext): string {
  const json = JSON.stringify(ctx).replace(/</g, '\\u003c');
  const headScript = `<script id="automind-resonance">window.AUTOMIND_RESONANCE = ${json};</script>`;
  const lessons = ctx.guidance.openCenterLessons
    .map((l) => `<li><b>${esc(l.center)}:</b> ${esc(l.lesson)}</li>`)
    .join('');
  const panel = `
<div id="automind-for-you" style="position:fixed;right:12px;bottom:12px;z-index:2147483000;max-width:320px;font:12px/1.45 system-ui,sans-serif;color:#F4EEFA">
  <button type="button" onclick="var p=document.getElementById('automind-for-you-body');p.style.display=p.style.display==='none'?'block':'none'" style="float:right;background:#2E1E52;color:#F4EEFA;border:1px solid #8E5AE0;border-radius:999px;padding:6px 12px;cursor:pointer">For you</button>
  <div id="automind-for-you-body" style="display:none;clear:both;margin-top:8px;background:#161026;border:1px solid #563A87;border-radius:14px;padding:12px">
    <div style="font-weight:600;margin-bottom:4px">${esc(ctx.name)} · ${esc(ctx.type)} · ${esc(ctx.profile)}</div>
    <div><b>Strategy:</b> ${esc(ctx.guidance.strategy)}</div>
    <div><b>Deciding (${esc(ctx.authority)}):</b> ${esc(ctx.guidance.decide)}</div>
    <div><b>On track:</b> ${esc(ctx.guidance.signature)} · <b>Off track:</b> ${esc(ctx.guidance.notSelf)}</div>
    ${ctx.guidance.profileArchetype ? `<div><b>Profile:</b> ${esc(ctx.guidance.profileArchetype)}</div>` : ''}
    ${lessons ? `<ul style="margin:6px 0 0 16px;padding:0">${lessons}</ul>` : ''}
    ${ctx.composition ? `<div style="opacity:.7;margin-top:6px">Personalized in the ${esc(ctx.composition.dimension)} dimension${ctx.liveSunGate ? ` · Sun in Gate ${ctx.liveSunGate} today` : ''}</div>` : ''}
  </div>
</div>`;
  let out = html.includes('</head>') ? html.replace('</head>', `${headScript}\n</head>`) : headScript + html;
  out = out.includes('</body>') ? out.replace(/<\/body>(?![\s\S]*<\/body>)/, `${panel}\n</body>`) : out + panel;
  return out;
}
