import {
  AuraType,
  BirthInput,
  CHANNELS,
  ChannelDef,
  ChartSystem,
  CompleteHumanDesignProfile,
  CENTER_META,
  GATE_NAMES,
  calculateCompleteHumanDesign,
} from './humanDesign.ts';

export type AgentStateLabel =
  | 'Responding'
  | 'Observing'
  | 'Initiating'
  | 'Reflecting'
  | 'Co-Creating'
  | 'Resting'
  | 'Coaching';

export interface TrainingMemoryEntry {
  id: string;
  timestamp: number;
  situation: string;
  userLesson: string;
  reconfiguration: string;
  impactMetric: 'Strategy' | 'Authority' | 'Deconditioning' | 'Synergy';
}

export interface AgentEntity {
  id: string;
  name: string;
  archetype: string;
  isUserTwin: boolean;
  accentColor: string;
  tunicColor: string;
  hd: CompleteHumanDesignProfile;
  state: AgentStateLabel;
  currentThought: string;
  targetZone: string;
  needs: {
    satisfaction: number; // 0-100
    clarity: number; // 0-100
    vitality: number; // 0-100
    resonance: number; // 0-100
  };
  soloCapabilities: string[];
  trainingMemory: TrainingMemoryEntry[];
  position: { x: number; z: number };
}

export interface ElectromagneticBridge {
  id: string;
  agentAId: string;
  agentBId: string;
  agentAName: string;
  agentBName: string;
  channel: ChannelDef;
  gateFromA: number;
  gateFromB: number;
  connectionType: 'Electromagnetic' | 'Companionship' | 'Compromise';
  lens: ChartSystem;
  synergyStrength: number; // 0-100
}

export interface EmergentAccomplishment {
  id: string;
  title: string;
  channelName: string;
  partners: string[];
  description: string;
  unlockedAt: number;
}

export interface QualitativeMetrics {
  strategyFidelity: number;
  authorityCoherence: number;
  deconditioningIndex: number;
  relationalEmergence: number;
  crossChartBalance: number;
  dominantPattern: string;
  recommendedModule: 'strategy_pulse' | 'bridge_builder' | 'decondition_mirror';
}

export interface ProbabilityBranch {
  id: string;
  title: string;
  probability: number; // 0-100
  alignmentTag: 'Not-Self Conditioning' | 'Aligned Strategy' | 'Emergent Breakthrough';
  summary: string;
  agentChoreography: Array<{
    step: number;
    actorName: string;
    partnerName?: string;
    action: string;
    dialogue: string;
    zone: 'courtyard' | 'pavilion' | 'garden' | 'amphitheater';
    activateBridge?: boolean;
  }>;
  actionableGuidance: string[];
  genieWorldPrompt: string;
}

export interface AdaptiveChallenge {
  id: string;
  module: 'strategy_pulse' | 'bridge_builder' | 'decondition_mirror';
  difficulty: number;
  prompt: string;
  contextHint: string;
  options: Array<{
    id: string;
    label: string;
    isAligned: boolean;
    feedback: string;
  }>;
}

const AURA_COLORS: Record<AuraType, { accent: string; tunic: string }> = {
  Manifestor: { accent: '#C85545', tunic: '#4A2624' },
  Generator: { accent: '#D4A359', tunic: '#334338' },
  'Manifesting Generator': { accent: '#E07A47', tunic: '#3F352A' },
  Projector: { accent: '#62A39F', tunic: '#243B46' },
  Reflector: { accent: '#A8B7C7', tunic: '#343A47' },
};

function soloCapabilitiesForType(type: AuraType): string[] {
  switch (type) {
    case 'Manifestor':
      return ['Initiate New Cycles', 'Inform the Field'];
    case 'Generator':
      return ['Sustain Craft Vitality', 'Sacral Signal Detection'];
    case 'Manifesting Generator':
      return ['Rapid Prototyping', 'Multi-Track Iteration'];
    case 'Projector':
      return ['Deep System Diagnostics', 'Precision Energy Guidance'];
    case 'Reflector':
      return ['Community Field Sampling', 'Lunar Cycle Perspective'];
  }
}

export function createAgent(
  id: string,
  name: string,
  archetype: string,
  birth: BirthInput,
  isUserTwin: boolean,
  position: { x: number; z: number }
): AgentEntity {
  const hd = calculateCompleteHumanDesign(birth);
  const trop = hd.charts.tropical;
  const palette = AURA_COLORS[trop.auraType];

  return {
    id,
    name,
    archetype,
    isUserTwin,
    accentColor: isUserTwin ? '#E4B86A' : palette.accent,
    tunicColor: isUserTwin ? '#2B3A42' : palette.tunic,
    hd,
    state: trop.auraType === 'Projector' ? 'Observing' : trop.auraType === 'Manifestor' ? 'Initiating' : trop.auraType === 'Reflector' ? 'Reflecting' : 'Responding',
    currentThought: `Aligned to ${trop.auraType} strategy: ${trop.strategy}.`,
    targetZone: 'courtyard',
    needs: {
      satisfaction: 74,
      clarity: 68,
      vitality: 82,
      resonance: 71,
    },
    soloCapabilities: soloCapabilitiesForType(trop.auraType),
    trainingMemory: isUserTwin
      ? [
          {
            id: 'seed-1',
            timestamp: Date.now() - 3600000,
            situation: 'Baseline Twin Calibration',
            userLesson: `Mirrors your Tropical (${trop.auraType} ${trop.profile}), Fagan-Bradley (${hd.charts.faganBradley.auraType}), True Sidereal (${hd.charts.trueSidereal.auraType}), and Draconic (${hd.charts.draconicTrue.profile}) blueprints.`,
            reconfiguration: `Primary strategy anchored to: ${trop.strategy}.`,
            impactMetric: 'Strategy',
          },
        ]
      : [],
    position,
  };
}

export function createInitialAgents(userBirth: BirthInput, userName = 'Your Twin'): AgentEntity[] {
  return [
    createAgent('twin-user', userName, 'Role-Model Twin', userBirth, true, { x: 0, z: 2 }),
    createAgent(
      'agent-solen',
      'Solen',
      'Courtyard Architect',
      { date: '1989-03-19', time: '07:40', location: 'Lisbon', utcOffset: 0 },
      false,
      { x: -6.5, z: -2.5 }
    ),
    createAgent(
      'agent-mira',
      'Mira',
      'Harmonic Guide',
      { date: '1996-11-04', time: '16:15', location: 'Kyoto', utcOffset: 9 },
      false,
      { x: 6.2, z: -3.2 }
    ),
    createAgent(
      'agent-kestrel',
      'Kestrel',
      'Catalyst Builder',
      { date: '1991-08-22', time: '21:10', location: 'Denver', utcOffset: -6 },
      false,
      { x: -4.2, z: 6.5 }
    ),
    createAgent(
      'agent-lyra',
      'Lyra',
      'Lunar Mirror',
      { date: '1998-05-11', time: '04:05', location: 'Montreal', utcOffset: -4 },
      false,
      { x: 5.8, z: 5.4 }
    ),
    createAgent(
      'agent-tomas',
      'Tomas',
      'Sanctuary Steward',
      { date: '1986-01-27', time: '13:25', location: 'Oaxaca', utcOffset: -6 },
      false,
      { x: 0.5, z: -7.2 }
    ),
  ];
}

export function detectElectromagneticBridges(
  agents: AgentEntity[],
  lens: ChartSystem
): ElectromagneticBridge[] {
  const bridges: ElectromagneticBridge[] = [];

  for (let i = 0; i < agents.length; i++) {
    for (let j = i + 1; j < agents.length; j++) {
      const a = agents[i];
      const b = agents[j];
      const gatesA = new Set(a.hd.charts[lens].allGateNumbers);
      const gatesB = new Set(b.hd.charts[lens].allGateNumbers);

      for (const ch of CHANNELS) {
        const aHasA = gatesA.has(ch.gateA);
        const aHasB = gatesA.has(ch.gateB);
        const bHasA = gatesB.has(ch.gateA);
        const bHasB = gatesB.has(ch.gateB);

        // True Electromagnetic: one has Gate A only, the other has Gate B only
        if (aHasA && !aHasB && bHasB && !bHasA) {
          bridges.push({
            id: `${a.id}-${b.id}-${ch.id}-${lens}`,
            agentAId: a.id,
            agentBId: b.id,
            agentAName: a.name,
            agentBName: b.name,
            channel: ch,
            gateFromA: ch.gateA,
            gateFromB: ch.gateB,
            connectionType: 'Electromagnetic',
            lens,
            synergyStrength: 92,
          });
        } else if (aHasB && !aHasA && bHasA && !bHasB) {
          bridges.push({
            id: `${a.id}-${b.id}-${ch.id}-${lens}`,
            agentAId: a.id,
            agentBId: b.id,
            agentAName: a.name,
            agentBName: b.name,
            channel: ch,
            gateFromA: ch.gateB,
            gateFromB: ch.gateA,
            connectionType: 'Electromagnetic',
            lens,
            synergyStrength: 92,
          });
        } else if (aHasA && aHasB && bHasA && bHasB) {
          bridges.push({
            id: `${a.id}-${b.id}-${ch.id}-${lens}`,
            agentAId: a.id,
            agentBId: b.id,
            agentAName: a.name,
            agentBName: b.name,
            channel: ch,
            gateFromA: ch.gateA,
            gateFromB: ch.gateB,
            connectionType: 'Companionship',
            lens,
            synergyStrength: 80,
          });
        } else if ((aHasA && aHasB && (bHasA || bHasB)) || (bHasA && bHasB && (aHasA || aHasB))) {
          bridges.push({
            id: `${a.id}-${b.id}-${ch.id}-${lens}`,
            agentAId: a.id,
            agentBId: b.id,
            agentAName: a.name,
            agentBName: b.name,
            channel: ch,
            gateFromA: aHasA ? ch.gateA : ch.gateB,
            gateFromB: bHasB ? ch.gateB : ch.gateA,
            connectionType: 'Compromise',
            lens,
            synergyStrength: 62,
          });
        }
      }
    }
  }

  return bridges.sort((x, y) => y.synergyStrength - x.synergyStrength);
}

export function deriveEmergentAccomplishments(
  bridges: ElectromagneticBridge[]
): EmergentAccomplishment[] {
  const seen = new Set<string>();
  const results: EmergentAccomplishment[] = [];
  for (const br of bridges) {
    if (br.connectionType !== 'Electromagnetic') continue;
    const key = `${br.channel.id}-${br.agentAId}-${br.agentBId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    results.push({
      id: key,
      title: br.channel.emergentCapability,
      channelName: `${br.channel.id} ${br.channel.name}`,
      partners: [br.agentAName, br.agentBName],
      description: `${br.agentAName} (Gate ${br.gateFromA} ${GATE_NAMES[br.gateFromA]}) + ${br.agentBName} (Gate ${br.gateFromB} ${GATE_NAMES[br.gateFromB]}) unlock: ${br.channel.emergentDescription}`,
      unlockedAt: Date.now(),
    });
  }
  return results;
}

export function calculateQualitativeMetrics(
  twin: AgentEntity,
  bridges: ElectromagneticBridge[],
  gameStats: { attempts: number; aligned: number; streak: number }
): QualitativeMetrics {
  const memCount = twin.trainingMemory.length;
  const twinElectros = bridges.filter(
    (b) => (b.agentAId === twin.id || b.agentBId === twin.id) && b.connectionType === 'Electromagnetic'
  ).length;
  const gameAccuracy = gameStats.attempts > 0 ? Math.round((gameStats.aligned / gameStats.attempts) * 100) : 70;

  const strategyFidelity = Math.min(99, Math.round(58 + memCount * 5 + (gameAccuracy - 50) * 0.45));
  const authorityCoherence = Math.min(99, Math.round(54 + twin.needs.clarity * 0.35 + gameStats.streak * 3));
  const deconditioningIndex = Math.min(99, Math.round(50 + memCount * 6 + gameAccuracy * 0.28));
  const relationalEmergence = Math.min(99, Math.round(45 + twinElectros * 9 + twin.needs.resonance * 0.25));

  const p = twin.hd.pillars;
  const avgPillar = (p.mind.score + p.body.score + p.ego.score + p.individuality.score) / 4;
  const crossChartBalance = Math.min(99, Math.round(avgPillar));

  const lowest = Math.min(strategyFidelity, deconditioningIndex, relationalEmergence);
  const recommendedModule: QualitativeMetrics['recommendedModule'] =
    lowest === strategyFidelity
      ? 'strategy_pulse'
      : lowest === relationalEmergence
      ? 'bridge_builder'
      : 'decondition_mirror';

  const trop = twin.hd.charts.tropical;
  const dominantPattern =
    lowest === deconditioningIndex && trop.undefinedCenters.length > 0
      ? `Open ${CENTER_META[trop.undefinedCenters[0]].name} amplification under interpersonal pressure.`
      : lowest === relationalEmergence
      ? `Untapped electromagnetic bridges across your ${trop.definition} architecture.`
      : `${trop.auraType} pacing drift when bypassing ${trop.authority} Authority.`;

  return {
    strategyFidelity,
    authorityCoherence,
    deconditioningIndex,
    relationalEmergence,
    crossChartBalance,
    dominantPattern,
    recommendedModule,
  };
}

export function generateAdaptiveChallenges(
  twin: AgentEntity,
  agents: AgentEntity[],
  bridges: ElectromagneticBridge[],
  difficulty: number
): AdaptiveChallenge[] {
  const trop = twin.hd.charts.tropical;
  const fagan = twin.hd.charts.faganBradley;
  const drac = twin.hd.charts.draconicTrue;
  const firstOpen = trop.undefinedCenters[0] ?? 'heart';
  const secondOpen = trop.undefinedCenters[1] ?? 'solar';
  const twinBridge = bridges.find(
    (b) => (b.agentAId === twin.id || b.agentBId === twin.id) && b.connectionType === 'Electromagnetic'
  );
  const partnerName = twinBridge
    ? twinBridge.agentAId === twin.id
      ? twinBridge.agentBName
      : twinBridge.agentAName
    : agents[1]?.name ?? 'Mira';

  return [
    {
      id: `sp-${difficulty}-1`,
      module: 'strategy_pulse',
      difficulty,
      prompt: `A collaborator urgently pitches a high-stakes pivot while you feel somatic static. Your Tropical Type is ${trop.auraType} with ${trop.authority} Authority. How does your Twin reconfigure?`,
      contextHint: `Strategy: ${trop.strategy} · Signature: ${trop.signature} · Not-Self: ${trop.notSelf}`,
      options: [
        {
          id: 'a',
          label: `Honor ${trop.authority} Authority and ${trop.strategy.toLowerCase()} before committing.`,
          isAligned: true,
          feedback: `Aligned! Waiting for clean ${trop.authority} clarity prevents ${trop.notSelf} and models sovereign pacing.`,
        },
        {
          id: 'b',
          label: 'Say yes immediately to prove capability and relieve their urgency.',
          isAligned: false,
          feedback: `Not-Self drift (${trop.notSelf}): rushing bypasses your ${trop.authority} signal and invites conditioning.`,
        },
        {
          id: 'c',
          label: 'Over-analyze mentally until the opportunity disappears completely.',
          isAligned: false,
          feedback: `Mind override: the Ajna can map options, yet ${trop.authority} Authority must make the decision.`,
        },
      ],
    },
    {
      id: `bb-${difficulty}-2`,
      module: 'bridge_builder',
      difficulty,
      prompt: twinBridge
        ? `Your Twin carries Gate ${twinBridge.agentAId === twin.id ? twinBridge.gateFromA : twinBridge.gateFromB} (${GATE_NAMES[twinBridge.agentAId === twin.id ? twinBridge.gateFromA : twinBridge.gateFromB]}). Which relational partnership completes the ${twinBridge.channel.id} Channel of ${twinBridge.channel.name} to unlock "${twinBridge.channel.emergentCapability}"?`
        : `Your Draconic (${drac.profile}) and Fagan-Bradley (${fagan.profile}) charts show complementary hanging gates. How does relational emergence activate?`,
      contextHint: twinBridge
        ? `Electromagnetic channels form when two distinct agents bridge complementary gates.`
        : `Look for electromagnetic partnership rather than solo forcing.`,
      options: [
        {
          id: 'a',
          label: twinBridge
            ? `Pair with ${partnerName} (Gate ${twinBridge.agentAId === twin.id ? twinBridge.gateFromB : twinBridge.gateFromA}) to unlock ${twinBridge.channel.emergentCapability}.`
            : `Co-create with ${partnerName} to bridge hanging gates into a shared channel.`,
          isAligned: true,
          feedback: `Electromagnetic lock achieved! Together you execute "${twinBridge?.channel.emergentCapability ?? 'Emergent Co-Creation'}" — impossible for either agent alone.`,
        },
        {
          id: 'b',
          label: 'Force the missing gate solo by burning extra willpower.',
          isAligned: false,
          feedback: 'Solo forcing exhausts open centers. Individuality in this network matures through true relational bridges.',
        },
        {
          id: 'c',
          label: 'Avoid interaction so no aura conditioning occurs.',
          isAligned: false,
          feedback: 'Isolation prevents conditioning friction but also blocks emergent capabilities.',
        },
      ],
    },
    {
      id: `dm-${difficulty}-3`,
      module: 'decondition_mirror',
      difficulty,
      prompt: `During a tense exchange, you suddenly feel pressured around "${CENTER_META[firstOpen].domain}". Your Tropical chart has an undefined ${CENTER_META[firstOpen].name} center. What is the clean mirror shift?`,
      contextHint: `Undefined ${CENTER_META[firstOpen].name}: ${CENTER_META[firstOpen].undefinedLesson}`,
      options: [
        {
          id: 'a',
          label: `Recognize the amplified pressure in your open ${CENTER_META[firstOpen].name}, step back to witness it, and return to ${trop.strategy.toLowerCase()}.`,
          isAligned: true,
          feedback: `Clean deconditioning! Turning your open ${CENTER_META[firstOpen].name} into a mirror of wisdom dissolves reactive tension.`,
        },
        {
          id: 'b',
          label: `Double down and match the other person's intensity to hold control.`,
          isAligned: false,
          feedback: `Amplification trap: undefined ${CENTER_META[firstOpen].name} centers magnify incoming waves when taken personally.`,
        },
        {
          id: 'c',
          label: `Deflect into your undefined ${CENTER_META[secondOpen].name} center instead.`,
          isAligned: false,
          feedback: `Shifting pressure to another open center keeps the Not-Self loop running.`,
        },
      ],
    },
  ];
}

export function buildDeterministicPossibilityBranches(
  situation: string,
  twin: AgentEntity,
  agents: AgentEntity[],
  bridges: ElectromagneticBridge[]
): ProbabilityBranch[] {
  const trop = twin.hd.charts.tropical;
  const drac = twin.hd.charts.draconicTrue;
  const fagan = twin.hd.charts.faganBradley;
  const partner =
    agents.find((a) => !a.isUserTwin && bridges.some((b) => (b.agentAId === twin.id && b.agentBId === a.id) || (b.agentBId === twin.id && b.agentAId === a.id))) ??
    agents.find((a) => !a.isUserTwin)!;
  const catalyst = agents.find((a) => !a.isUserTwin && a.id !== partner.id) ?? agents[2] ?? partner;
  const sharedBridge = bridges.find(
    (b) =>
      (b.agentAId === twin.id && b.agentBId === partner.id) ||
      (b.agentBId === twin.id && b.agentAId === partner.id)
  );

  return [
    {
      id: 'branch-aligned',
      title: `Aligned ${trop.auraType} Reconfiguration`,
      probability: 46,
      alignmentTag: 'Aligned Strategy',
      summary: `${twin.name} pauses to honor ${trop.authority} Authority in "${situation}", letting Fagan-Bradley somatic pacing calm reactivity before speaking.`,
      agentChoreography: [
        {
          step: 1,
          actorName: twin.name,
          partnerName: partner.name,
          action: 'Steps into the sunlit courtyard and anchors breath before replying.',
          dialogue: `I notice the pull to react, so I'm honoring my ${trop.authority} Authority first.`,
          zone: 'courtyard',
        },
        {
          step: 2,
          actorName: partner.name,
          partnerName: twin.name,
          action: 'Approaches calmly, recognizing the shift from tension to clear boundaries.',
          dialogue: `Your groundedness changed the room — let's map this with clarity.`,
          zone: 'pavilion',
          activateBridge: true,
        },
        {
          step: 3,
          actorName: twin.name,
          partnerName: partner.name,
          action: 'Completes the aligned resolution and records the somatic cue for the user.',
          dialogue: `Outcome: ${trop.signature} restored without compromising boundaries.`,
          zone: 'garden',
          activateBridge: true,
        },
      ],
      actionableGuidance: [
        `Apply ${trop.strategy} before committing to any immediate request.`,
        `Cross-check bodily steadiness using your Fagan-Bradley ${fagan.auraType} anchor.`,
        `Translate the insight into one clear sentence rather than over-explaining.`,
      ],
      genieWorldPrompt: `First-person POV walking steadily forward down a sunlit travertine botanical courtyard toward a warm cedar and glass pavilion where a calm figure waits beside a reflective pool. Soft gravel footsteps, gentle breeze through olive leaves, dappled golden afternoon light, continuous camera movement without cuts.`,
    },
    {
      id: 'branch-breakthrough',
      title: `Emergent ${sharedBridge?.channel.emergentCapability ?? 'Relational'} Synthesis`,
      probability: 23,
      alignmentTag: 'Emergent Breakthrough',
      summary: `By inviting ${partner.name} into the exchange, an electromagnetic ${sharedBridge?.channel.name ?? 'synergy'} bridge unlocks a third-way breakthrough neither could achieve solo.`,
      agentChoreography: [
        {
          step: 1,
          actorName: twin.name,
          partnerName: catalyst.name,
          action: 'Signals openness to collaborate rather than solving the friction in isolation.',
          dialogue: `My Draconic ${drac.profile} sees a larger pattern — let's bring ${partner.name} in.`,
          zone: 'amphitheater',
        },
        {
          step: 2,
          actorName: partner.name,
          partnerName: twin.name,
          action: 'Bridges complementary gates, igniting an electromagnetic resonance arc.',
          dialogue: `With our channels linked (${sharedBridge?.channel.id ?? 'electromagnetic'}), a whole new path opens.`,
          zone: 'courtyard',
          activateBridge: true,
        },
        {
          step: 3,
          actorName: catalyst.name,
          partnerName: twin.name,
          action: 'Joins the circle as the community adopts the breakthrough solution.',
          dialogue: `That collaborative move dissolved the bottleneck cleanly.`,
          zone: 'pavilion',
          activateBridge: true,
        },
      ],
      actionableGuidance: [
        `Invite a complementary perspective instead of pushing through solo willpower.`,
        `Notice how ${sharedBridge ? `Channel ${sharedBridge.channel.id} (${sharedBridge.channel.name})` : 'electromagnetic chemistry'} turns friction into creative fuel.`,
        `Document the shared agreement while resonance is high.`,
      ],
      genieWorldPrompt: `First-person POV gliding smoothly across an architectural stone amphitheater surrounded by sunlit cypress trees and glowing brass geometric sculptures as warm amber sunlight washes over a tranquil sanctuary pavilion. Crisp stone footsteps, rustling leaves, fountain water splashes, continuous first-person motion.`,
    },
    {
      id: 'branch-notself',
      title: `Not-Self ${trop.notSelf} Conditioning Loop`,
      probability: 31,
      alignmentTag: 'Not-Self Conditioning',
      summary: `If external pressure overrides ${trop.authority} Authority, open-center conditioning triggers ${trop.notSelf} and premature friction.`,
      agentChoreography: [
        {
          step: 1,
          actorName: catalyst.name,
          partnerName: twin.name,
          action: 'Pressures for an immediate answer in the central courtyard.',
          dialogue: `We need a decision right now — don't overthink it.`,
          zone: 'courtyard',
        },
        {
          step: 2,
          actorName: twin.name,
          partnerName: catalyst.name,
          action: 'Reacts prematurely from undefined-center urgency, creating static.',
          dialogue: `Fine, I'll handle all of it myself... (Not-Self ${trop.notSelf} rising).`,
          zone: 'garden',
        },
        {
          step: 3,
          actorName: twin.name,
          action: 'Steps away to recalibrate and spots the exact pivot moment to correct it.',
          dialogue: `Course-correction cue: next time, pause 20 minutes before answering.`,
          zone: 'garden',
        },
      ],
      actionableGuidance: [
        `Watch for the early body cue of ${trop.notSelf} — it is a signpost, not a failure.`,
        `Buy space with: "Let me sit with this and come back to you clearly."`,
        `Discharge borrowed emotional or adrenaline pressure in a quiet space.`,
      ],
      genieWorldPrompt: `First-person POV walking briskly along a shadowed stone colonnade at dusk as cool evening wind rustles dry reeds and distant lantern light glows ahead inside a quiet garden sanctuary. Brisk footsteps on flagstone, wind through reeds, continuous first-person movement without cuts.`,
    },
  ];
}
