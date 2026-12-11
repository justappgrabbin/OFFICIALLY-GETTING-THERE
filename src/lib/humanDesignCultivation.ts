/**
 * Authentic Human Design & MyLife Self-Cultivation Knowledge Base
 * Recovered & unified from donor repositories:
 *  - justappgrabbin/automind-resonance-network (reading.py, cultivation.py, assistance.py)
 *  - justappgrabbin/Generative-reality (humanDesign.ts CENTER_META, CHANNELS, four-pillar synthesis)
 *
 * Designed to cultivate the self for success: giving clear English explanations,
 * practical decision conditions, deconditioning lessons, and bounded self-cultivation practices.
 */

import type { PersonalResonanceProfile } from '../types/automind.ts';
import { CENTER_META, CHANNELS, GATE_NAMES, type CenterId } from './generativeReality/humanDesign.ts';

export interface TypeCultivationGuide {
  type: string;
  strategy: string;
  signature: string;
  notSelf: string;
  coreRole: string;
  howToSucceed: string[];
  dailyConditions: string;
  deconditioningCue: string;
}

export interface AuthorityCultivationGuide {
  authority: string;
  headline: string;
  howToDecide: string;
  warningSignal: string;
  practice: string;
}

export interface ProfileCultivationGuide {
  profile: string;
  archetype: string;
  summary: string;
  growthPath: string;
}

export interface MyLifeLayerProtocol {
  layer: number;
  name: string;
  title: string;
  purpose: string;
  target: string;
  alternative: string;
  prompts: string[];
}

export interface CultivationProfileState {
  enabled: boolean;
  initialLayer: number;
  northStar: string;
  quarterGoal: string;
  currentPattern: string;
  riskSignal: string;
  soundingBoard: string;
  updatedAt: string | null;
}

export interface CultivationPracticeLog {
  id: string;
  layer: number;
  layerName: string;
  prompt: string;
  chosenAction: string;
  outcome: 'supported' | 'friction' | 'insight';
  reflection: string;
  createdAt: string;
}

export const TYPE_GUIDES: Record<string, TypeCultivationGuide> = {
  Projector: {
    type: 'Projector',
    strategy: 'Wait for Recognition and the Invitation',
    signature: 'Success',
    notSelf: 'Bitterness',
    coreRole:
      'You are designed to see deeply into systems, people, and energy flows—guiding where effort actually pays off rather than grinding through raw labor.',
    howToSucceed: [
      'Master a domain or system you genuinely love while waiting; your clarity is what magnetizes the right invitations.',
      'Invest your energy only where your perspective is specifically recognized and invited—uninvited advice drains you and breeds bitterness.',
      'Build rest and decompression buffers into your day before exhaustion sets in; your aura absorbs and amplifies other people’s energy.',
    ],
    dailyConditions:
      'Protect unhurried study time, spend time around people who ask for your insight, and step away to discharge borrowed sacral momentum before sleep.',
    deconditioningCue:
      'Notice when you feel tempted to prove your worth by overworking or pushing into rooms that have not recognized your voice.',
  },
  Generator: {
    type: 'Generator',
    strategy: 'Wait to Respond',
    signature: 'Satisfaction',
    notSelf: 'Frustration',
    coreRole:
      'You carry sustainable creative and building vitality. When your Sacral responds to the right work, you generate momentum that lifts an entire ecosystem.',
    howToSucceed: [
      'Let life bring concrete options, questions, and prompts to you—then check your immediate gut response before committing.',
      'Drop projects that feel like pure obligation; sustained frustration is your precision signal that you initiated from the mind instead of response.',
      'Focus on mastery and step-by-step craft; plateaus are normal right before a jump in skill.',
    ],
    dailyConditions:
      'Use your energy fully on work that lights up your Sacral so you arrive at rest cleanly satisfied rather than wired and restless.',
    deconditioningCue:
      'Catch mental forcing (“I should make something happen right now”) and look instead at what is already in front of you asking for a yes or no.',
  },
  'Manifesting Generator': {
    type: 'Manifesting Generator',
    strategy: 'Wait to Respond, then Inform before acting',
    signature: 'Satisfaction & Peace',
    notSelf: 'Frustration & Anger',
    coreRole:
      'You are a rapid multi-track builder and efficiency pioneer, designed to find faster paths, test prototypes, and pivot without apology.',
    howToSucceed: [
      'Respond first, move quickly to test in reality, and inform the people affected by your velocity so they can move with you instead of resisting.',
      'Give yourself permission to skip redundant steps and drop detours once you have extracted the lesson—nonlinear paths are your efficiency.',
      'Pair your speed with a quick check-in on your authority so you do not outrun a key detail you actually care about.',
    ],
    dailyConditions:
      'Keep 2–3 living creative tracks open so your energy stays engaged, and announce pivots clearly to collaborators.',
    deconditioningCue:
      'Stop apologizing for changing direction; notice if anger or frustration spikes when you skip informing or force a linear pace.',
  },
  Manifestor: {
    type: 'Manifestor',
    strategy: 'Inform before initiating',
    signature: 'Peace',
    notSelf: 'Anger',
    coreRole:
      'You are designed to spark new cycles, open doors that did not exist before, and set creative waves in motion independently.',
    howToSucceed: [
      'Inform the people who will be impacted before you move—not to ask permission, but to clear unnecessary friction and protect your peace.',
      'Honor your creative surges followed by genuine rest cycles; you are not meant to sustain constant output like a Sacral type.',
      'Design autonomous workspaces where you can initiate cleanly without micro-management.',
    ],
    dailyConditions:
      'Protect uninterrupted initiation windows and communicate your direction early so allies clear the runway.',
    deconditioningCue:
      'Watch for shrinking yourself to avoid conflict—or moving in total silence and feeling angry when others push back in surprise.',
  },
  Reflector: {
    type: 'Reflector',
    strategy: 'Wait a full Lunar Cycle (28 days) for major decisions',
    signature: 'Surprise & Delight',
    notSelf: 'Disappointment',
    coreRole:
      'With all centers open, you are the living barometer of your environment and community—sampling the health of spaces and reflecting truth clearly.',
    howToSucceed: [
      'Curate your physical environment and circle first; when you are in the right place, the right opportunities and people naturally meet you.',
      'Give big decisions time to breathe across changing moods and perspectives—talk them out with trusted sounding boards without rushing.',
      'Treat disappointment as environmental feedback rather than a personal flaw.',
    ],
    dailyConditions:
      'Ensure you have a restorative space of your own to clear out the day’s absorbed field and track lunar shifts in your Notebook.',
    deconditioningCue:
      'Notice when you identify too tightly with a passing emotion or someone else’s urgency instead of letting the weather pass through.',
  },
};

export const AUTHORITY_GUIDES: Record<string, AuthorityCultivationGuide> = {
  Emotional: {
    authority: 'Emotional (Solar Plexus)',
    headline: 'There is no truth in the now — ride the wave to clarity.',
    howToDecide:
      'Never commit at the top of excitement or the bottom of a dip. Sleep on important decisions, notice how the choice feels across multiple moods, and say yes when calm clarity settles (~80% steady rather than frantic certainty).',
    warningSignal: 'Pressure to answer immediately or make promises while emotionally surged.',
    practice: 'Default phrase: “Let me sit with this and get back to you tomorrow.”',
  },
  Sacral: {
    authority: 'Sacral',
    headline: 'Trust the immediate, physical gut response in the present moment.',
    howToDecide:
      'Ask yourself or have a partner ask clean yes/no questions. Listen for the visceral lean-in (“uh-huh”) versus contraction (“unh-unh”) before your mind invents pros and cons.',
    warningSignal: 'Over-rationalizing a commitment your body already quietly rejected.',
    practice: 'Notice the very first physical shift within 2 seconds of seeing an option.',
  },
  Splenic: {
    authority: 'Splenic',
    headline: 'Quiet, instantaneous intuition speaks once in the moment.',
    howToDecide:
      'Pay attention to subtle, calm, immediate bodily knowing about what is safe, healthy, and timely right now. It never shouts or repeats endlessly like fear.',
    warningSignal: 'Overriding a quiet first instinct because you want logical proof first.',
    practice: 'Log quiet first impressions in your Notebook and review their accuracy over time.',
  },
  Ego: {
    authority: 'Ego / Heart',
    headline: 'Commit only when your genuine willpower and self-interest are behind it.',
    howToDecide:
      'Ask bluntly: “Do I truly want this? Is the exchange fair for my energy and commitments?” Only promise what your heart genuinely wants to deliver.',
    warningSignal: 'Saying yes out of guilt or over-promising when your willpower tank is empty.',
    practice: 'Make fewer, cleaner promises—and build recovery into every commitment.',
  },
  'Self-Projected': {
    authority: 'Self-Projected (G-Center)',
    headline: 'Hear your own truth by speaking freely without trying to convince anyone.',
    howToDecide:
      'Talk decisions out loud with trusted sounding boards who do not try to tell you what to do. Listen to the tone and conviction of your own voice—does it feel like *you*?',
    warningSignal: 'Asking others what you should do instead of listening to what comes out of your own mouth.',
    practice: 'Record a 2-minute voice or written reflection on a choice and notice which option sounds alive.',
  },
  Environmental: {
    authority: 'Environmental / Mental',
    headline: 'Clarity arrives through the right physical space and honest dialogue.',
    howToDecide:
      'Change your room or talk through the decision across several trusted people—not for their advice, but to feel how the choice lands in your body in different spaces.',
    warningSignal: 'Trying to solve life decisions isolated inside an anxious mental loop.',
    practice: 'Test big ideas in the physical place where you would actually live or work on them.',
  },
  Lunar: {
    authority: 'Lunar',
    headline: 'Clarity unfolds across the 28-day lunar cycle.',
    howToDecide:
      'Let major choices travel through a full cycle of gates and conversations; observe which options still feel clean and surprising after every phase.',
    warningSignal: 'Being pressured into snap commitments by fast-moving environments.',
    practice: 'Track big questions in your Notebook across four weekly checkpoints.',
  },
};

export const PROFILE_GUIDES: Record<string, ProfileCultivationGuide> = {
  '1/3': {
    profile: '1/3',
    archetype: 'Investigator · Martyr (Experimenter)',
    summary: 'You build unshakeable mastery by combining deep foundational research (Line 1) with real-world trial and discovery (Line 3).',
    growthPath: 'Treat every unexpected twist as empirical data—not failure. Your authority grows when your research meets hands-on testing.',
  },
  '1/4': {
    profile: '1/4',
    archetype: 'Investigator · Opportunist',
    summary: 'You study until your foundation is solid (Line 1), then share your mastery naturally through trusted friendships and networks (Line 4).',
    growthPath: 'Nurture quality relationships before you need them; your opportunities arrive through warm connection.',
  },
  '2/4': {
    profile: '2/4',
    archetype: 'Hermit · Opportunist',
    summary: 'You develop natural gifts in protected solitude (Line 2) and get called out to share them by your network (Line 4).',
    growthPath: 'Protect alone time fiercely without isolating completely; notice what others repeatedly ask you to help with.',
  },
  '2/5': {
    profile: '2/5',
    archetype: 'Hermit · Heretic',
    summary: 'Natural brilliance refined in solitude (Line 2) paired with a reputation for practical breakthroughs when called upon (Line 5).',
    growthPath: 'Clarify expectations before accepting rescue missions—step in only for practical problems you genuinely want to solve.',
  },
  '3/5': {
    profile: '3/5',
    archetype: 'Experimenter · Practical Problem-Solver',
    summary: 'You learn what truly works by testing life directly (Line 3), turning hard-won discovery into universal solutions for others (Line 5).',
    growthPath: 'Be candid about what you can and cannot solve; your real-world resilience is your sharpest credential.',
  },
  '3/6': {
    profile: '3/6',
    archetype: 'Experimenter · Role Model',
    summary: 'Hands-on trial and resilience (Line 3) maturing into calm, lived wisdom and long-range perspective (Line 6).',
    growthPath: 'Honor both experimentation and stepping back to integrate; your lived honesty makes you a trustworthy guide.',
  },
  '4/6': {
    profile: '4/6',
    archetype: 'Opportunist · Role Model',
    summary: 'Deep relational roots (Line 4) combined with a three-stage arc toward authentic role-model leadership (Line 6).',
    growthPath: 'Build a circle based on integrity; your example influences your community more than any pitch.',
  },
  '4/1': {
    profile: '4/1',
    archetype: 'Opportunist · Investigator',
    summary: 'A rare fixed-fate trajectory: warm community connection (Line 4) anchored on a deeply researched personal foundation (Line 1).',
    growthPath: 'Stay loyal to your own course and foundation; the right allies align around your steadiness.',
  },
  '5/1': {
    profile: '5/1',
    archetype: 'Heretic · Investigator',
    summary: 'Others project practical leadership onto you (Line 5), and your deep underlying research (Line 1) lets you deliver real solutions.',
    growthPath: 'Set crystal-clear boundaries around deliverables and take time to verify your foundations before stepping onstage.',
  },
  '5/2': {
    profile: '5/2',
    archetype: 'Heretic · Hermit',
    summary: 'A self-motivated natural talent (Line 2) who gets called out to deliver practical breakthroughs at pivotal moments (Line 5).',
    growthPath: 'Choose which calls deserve your energy and guard your quiet recharge space between surges.',
  },
  '6/2': {
    profile: '6/2',
    archetype: 'Role Model · Hermit',
    summary: 'An elevated perspective that matures into embodied leadership (Line 6) fueled by quiet natural genius (Line 2).',
    growthPath: 'Trust your need to step back and observe; when the right call arrives, your authenticity speaks for itself.',
  },
  '6/3': {
    profile: '6/3',
    archetype: 'Role Model · Experimenter',
    summary: 'A lifelong pioneer who combines broad role-model vision (Line 6) with continuous hands-on experimentation (Line 3).',
    growthPath: 'Give yourself permission to keep iterating even as you lead—your willingness to test, adapt, and stay real is what inspires trust.',
  },
};

export const MYLIFE_SIX_LAYERS: MyLifeLayerProtocol[] = [
  {
    layer: 1,
    name: 'Body OS',
    title: 'Physical baseline before ambition',
    purpose: 'Stabilize your nervous system, energy pacing, and physical recovery so decisions come from vitality instead of depletion.',
    target: 'Take a 5-minute walk or physical reset',
    alternative: 'Take a deliberate water & breathing pause',
    prompts: [
      'Before focused work, choose a brief walk or a water pause.',
      'When energy dips, choose a brief walk or a water pause.',
      'At the next transition today, reset your body before starting the next task.',
    ],
  },
  {
    layer: 2,
    name: 'Crisis OS',
    title: 'Space before impulse',
    purpose: 'Insert a calm buffer between pressure and reaction so your Authority—not urgency—guides your response.',
    target: 'Write a private note before responding',
    alternative: 'Take three slow breaths before responding',
    prompts: [
      'Before answering a demanding message, choose writing a note or taking three breaths.',
      'Before saying yes to a small commitment, pause to check your true Authority.',
      'Before your next response under pressure, create 30 seconds of calm space.',
    ],
  },
  {
    layer: 3,
    name: 'Time OS',
    title: 'One protected creation block',
    purpose: 'Reserve one distraction-free block for your highest-leverage work instead of scattering energy across reactive requests.',
    target: 'Work in one protected morning block',
    alternative: 'Work in one protected afternoon block',
    prompts: [
      'For one quarter-goal milestone, protect either a morning block or an afternoon block.',
      'Choose a single concrete deliverable you can complete inside one uninterrupted session.',
      'Close extra tabs and anchor one focus block around your strongest energy window.',
    ],
  },
  {
    layer: 4,
    name: 'Relationship OS',
    title: 'Signal before pressure',
    purpose: 'Communicate capacity, recognition, and expectations clearly so collaborations generate electromagnetic synergy instead of resentment.',
    target: 'Clarify expectations in writing',
    alternative: 'Clarify expectations in a calm conversation',
    prompts: [
      'When a commitment feels uncertain, choose writing or conversation to clarify capacity.',
      'Before promising help, name the exact scope you can genuinely sustain.',
      'Share appreciation or recognition directly with one ally in your circle today.',
    ],
  },
  {
    layer: 5,
    name: 'Decision OS',
    title: 'Decisions with a holding period',
    purpose: 'Separate reversible experiments from major commitments and verify decisions against your Human Design Authority.',
    target: 'List reversible options first',
    alternative: 'List key constraints & boundaries first',
    prompts: [
      'For a live choice, list its reversible options first or its non-negotiable constraints first.',
      'Apply your Authority holding period before locking in a quarter-goal direction.',
      'Name the one observation that would confirm or revise your current choice.',
    ],
  },
  {
    layer: 6,
    name: 'Identity OS',
    title: 'Self-defined direction',
    purpose: 'Act from your authentic North Star and lived wisdom rather than conditioning or external pressure.',
    target: 'Describe your next step privately in your Notebook',
    alternative: 'Sound out your next step with a trusted ally',
    prompts: [
      'Write what remains true for you when external approval and urgency fall away.',
      'Review whether your current week serves your North Star or borrowed expectations.',
      'Record one honest observation of your own alignment without judging the outcome.',
    ],
  },
];

export const CONSCIOUSNESS_FIELD_DESCRIPTIONS: Record<string, { role: string; guidance: string }> = {
  Mind: {
    role: 'Conceptual synthesis, clarity, and organizing patterns into actionable frameworks.',
    guidance: 'Use Mind for research and sharing clear insights—never to override your bodily Authority on life choices.',
  },
  Body: {
    role: 'Somatic grounding, physical rhythm, vitality, and tangible execution.',
    guidance: 'Honor real physical cues, sleep, and pacing; sustainable success rests on an unhurried body.',
  },
  Heart: {
    role: 'Willpower, commitments, value exchange, and emotional courage.',
    guidance: 'Align commitments with genuine desire and fair exchange so your effort builds trust.',
  },
  Soul: {
    role: 'Magnetic direction, deeper purpose, love, and alignment with the right environment.',
    guidance: 'Notice which spaces and collaborators naturally feel expansive and welcoming.',
  },
  Spirit: {
    role: 'Creative mutation, originality, and emotional/artistic breakthrough.',
    guidance: 'Allow creative pulses to emerge organically rather than forcing constant sameness.',
  },
  Shadow: {
    role: 'Unexamined conditioning, friction signals, and hidden leverage points.',
    guidance: 'Treat friction as diagnostic data revealing where a boundary or expectation needs updating.',
  },
  Light: {
    role: 'Visibility, contribution, recognition, and illuminating paths for others.',
    guidance: 'Share your brightest work where it is welcomed and can genuinely serve.',
  },
  Void: {
    role: 'Stillness, decompression, fertile emptiness, and reset between cycles.',
    guidance: 'Protect quiet pauses so the next authentic wave has space to form.',
  },
  Source: {
    role: 'Whole-system coherence integrating all layers of your design and timing.',
    guidance: 'Return here whenever fragmented tasks make you lose sight of the whole picture.',
  },
};

/** Normalize center names from our backend (e.g. 'Solar Plexus', 'G Center', 'Heart') to CENTER_META keys */
export function getCenterGuidance(centerName: string): {
  name: string;
  domain: string;
  definedGift: string;
  undefinedLesson: string;
} {
  const key = centerName.toLowerCase();
  let id: CenterId = 'g';
  if (key.includes('head')) id = 'head';
  else if (key.includes('ajna')) id = 'ajna';
  else if (key.includes('throat')) id = 'throat';
  else if (key.includes('heart') || key.includes('ego') || key.includes('will')) id = 'heart';
  else if (key.includes('sacral')) id = 'sacral';
  else if (key.includes('solar') || key.includes('plexus') || key.includes('emotion')) id = 'solar';
  else if (key.includes('spleen')) id = 'spleen';
  else if (key.includes('root')) id = 'root';
  else id = 'g';
  return CENTER_META[id];
}

export function getChannelGuidance(gateA: number, gateB: number): {
  name: string;
  circuit: string;
  emergentCapability: string;
  emergentDescription: string;
} | null {
  const found = CHANNELS.find(
    (c) => (c.gateA === gateA && c.gateB === gateB) || (c.gateA === gateB && c.gateB === gateA)
  );
  if (!found) return null;
  return {
    name: found.name,
    circuit: found.circuit,
    emergentCapability: found.emergentCapability,
    emergentDescription: found.emergentDescription,
  };
}

export function getGateCultivationNote(gate: number): {
  name: string;
  channels: Array<{ partner: number; name: string; capability: string; description: string }>;
} {
  const name = GATE_NAMES[gate] ?? `Gate ${gate}`;
  const matching = CHANNELS.filter((c) => c.gateA === gate || c.gateB === gate).map((c) => ({
    partner: c.gateA === gate ? c.gateB : c.gateA,
    name: c.name,
    capability: c.emergentCapability,
    description: c.emergentDescription,
  }));
  return { name, channels: matching };
}

export function getTypeGuide(hdType?: string): TypeCultivationGuide {
  if (!hdType) return TYPE_GUIDES.Projector;
  if (TYPE_GUIDES[hdType]) return TYPE_GUIDES[hdType];
  const lower = hdType.toLowerCase();
  if (lower.includes('manifesting')) return TYPE_GUIDES['Manifesting Generator'];
  if (lower.includes('generator')) return TYPE_GUIDES.Generator;
  if (lower.includes('manifestor')) return TYPE_GUIDES.Manifestor;
  if (lower.includes('reflector')) return TYPE_GUIDES.Reflector;
  return TYPE_GUIDES.Projector;
}

export function getAuthorityGuide(authority?: string): AuthorityCultivationGuide {
  if (!authority) return AUTHORITY_GUIDES.Emotional;
  const lower = authority.toLowerCase();
  if (lower.includes('emotion') || lower.includes('solar')) return AUTHORITY_GUIDES.Emotional;
  if (lower.includes('sacral')) return AUTHORITY_GUIDES.Sacral;
  if (lower.includes('spleen') || lower.includes('splenic')) return AUTHORITY_GUIDES.Splenic;
  if (lower.includes('ego') || lower.includes('heart')) return AUTHORITY_GUIDES.Ego;
  if (lower.includes('self')) return AUTHORITY_GUIDES['Self-Projected'];
  if (lower.includes('lunar')) return AUTHORITY_GUIDES.Lunar;
  return AUTHORITY_GUIDES.Environmental;
}

export function getProfileGuide(profileStr?: string): ProfileCultivationGuide | null {
  if (!profileStr) return null;
  const clean = profileStr.replace(/\s+/g, '');
  return PROFILE_GUIDES[clean] ?? null;
}

/**
 * Generates a complete, substantive English structural reading adapted from
 * justappgrabbin/automind-resonance-network/automind/resonance/reading.py.
 * Never returns a blank field or bare coordinate dump.
 */
export function buildPersonalStructuralReading(profile: PersonalResonanceProfile): {
  headline: string;
  paragraphs: string[];
  typeGuide: TypeCultivationGuide;
  authorityGuide: AuthorityCultivationGuide;
  profileGuide: ProfileCultivationGuide | null;
  definedCenterCards: Array<{ center: string; domain: string; definedGift: string }>;
  undefinedCenterCards: Array<{ center: string; domain: string; undefinedLesson: string }>;
  channelCards: Array<{ gates: string; name: string; circuit: string; capability: string; description: string }>;
} {
  const hd = profile.humanDesign;
  const typeGuide = getTypeGuide(hd.type);
  const authorityGuide = getAuthorityGuide(hd.authority);
  const profileGuide = getProfileGuide(hd.profile);

  const centerEntries = Object.values(hd.centers ?? {});
  const definedList = centerEntries.filter((c) => c.defined).map((c) => c.name);
  const undefinedList = centerEntries.filter((c) => !c.defined).map((c) => c.name);
  const channelsList = hd.channels ?? [];

  const definedCenterCards = definedList.map((c: string) => {
    const meta = getCenterGuidance(c);
    return { center: meta.name, domain: meta.domain, definedGift: meta.definedGift };
  });

  const undefinedCenterCards = undefinedList.map((c: string) => {
    const meta = getCenterGuidance(c);
    return { center: meta.name, domain: meta.domain, undefinedLesson: meta.undefinedLesson };
  });

  const channelCards = channelsList.map((ch) => {
    const g = getChannelGuidance(ch.a, ch.b);
    return {
      gates: `${ch.a}–${ch.b}`,
      name: g?.name ?? `${ch.centerA} ↔ ${ch.centerB}`,
      circuit: g?.circuit ?? 'Integration',
      capability: g?.emergentCapability ?? `${ch.a}–${ch.b} Channel`,
      description:
        g?.emergentDescription ??
        `Connects ${ch.centerA} and ${ch.centerB} to provide consistent energetic flow.`,
    };
  });

  const dominantField = profile.dominant?.field ?? 'Mind';
  const fieldMeta = CONSCIOUSNESS_FIELD_DESCRIPTIONS[dominantField];

  const p1 = `Your structural design shows a ${hd.type} configuration with ${hd.authority} Authority, Profile ${hd.profile}${
    profileGuide ? ` (${profileGuide.archetype})` : ''
  }, and ${hd.definition.type}. Your path to ${typeGuide.signature} begins with your core strategy: ${
    typeGuide.strategy
  }. ${typeGuide.coreRole}`;

  const p2 = `In real decisions, ${authorityGuide.headline} ${authorityGuide.howToDecide} You have ${
    definedList.length
  } defined center${definedList.length === 1 ? '' : 's'} (${
    definedList.join(', ') || 'none'
  }) supplying your reliable personal strengths, and ${undefinedList.length} open center${
    undefinedList.length === 1 ? '' : 's'
  } (${undefinedList.join(', ') || 'none'}) where you sample others and cultivate deep wisdom once you stop mistaking borrowed pressure for your own.`;

  const p3 = `Your dominant Consciousness Field right now is ${dominantField}${
    fieldMeta ? ` — ${fieldMeta.role} ${fieldMeta.guidance}` : ''
  } Remember: Personality (conscious) and Design (unconscious, 88° solar arc prior) are two complementary layers of your single living architecture. Use this reading as an empirical map to put yourself in conditions where you thrive—and test every insight through your daily practice and Science Notebook.`;

  return {
    headline: `${profile.name} · ${hd.type} (${hd.profile}) · ${hd.authority} Authority`,
    paragraphs: [p1, p2, p3],
    typeGuide,
    authorityGuide,
    profileGuide,
    definedCenterCards,
    undefinedCenterCards,
    channelCards,
  };
}
