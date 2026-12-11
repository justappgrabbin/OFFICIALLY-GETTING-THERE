import type {
  CalculatedPersonalProfile,
  PlanetaryActivationRecord,
  ResonanceMeshPost,
  ResonanceNetworkStore,
} from '../resonance-network/nodeRuntimeBridge.ts';
import {
  LAB_EXPERIMENTS,
  analyzeHarmonyVsResonance,
  classifyLineHarmonyOrResonance,
  comparePersonalProfiles,
} from '../resonance-network/nodeRuntimeBridge.ts';
import { CHANNELS } from '../resonance-network/original/HumanDesignEngine.js';
import type { EvaluatedAppAvailability } from './resonanceEngine.ts';
import type { ConstituentNode } from '../../src/types/runtime.ts';

export interface PositionMeshPeerLink {
  userId: string;
  name: string;
  hdType: string;
  relationship: 'shared-gate' | 'channel-bridge';
  peerGate: number;
  peerLine?: number;
  lineDynamics?: 'Harmony' | 'Resonance' | 'Cross-Line';
  linePairLabel?: string;
  channelLabel?: string;
  centers?: string;
}

export interface IndividualPositionMesh {
  positionIndex: number; // 1..26
  positionKey: string; // e.g. Personality:Sun or Design:Moon
  side: 'Personality' | 'Design';
  planet: string;
  gate: number;
  line: number;
  color: number;
  tone: number;
  base: number; // strictly 1..5
  wheelProvenanceCode: 1 | 2 | 3; // d + 2p
  center: string;
  keyword: string;
  hexagramName: string;
  zodiacSign: string;
  house12: number;
  house8: number;
  overlappingPositionsInSelf: string[]; // other activations in the 26 sharing this Gate
  connectedPeers: PositionMeshPeerLink[];
  connectedApps: Array<{
    appId: string;
    name: string;
    state: string;
    linkKind: 'active-transit-match' | 'next-window-match' | 'planet-rule-anchor';
  }>;
  connectedLabExperiments: Array<{
    id: string;
    title: string;
    field: string;
    planet: string;
  }>;
  connectedNotebookEntries: Array<{
    id: string;
    title: string;
    section: string;
  }>;
  connectedPosts: Array<{
    id: string;
    title: string;
    authorName: string;
    channelTopic: string;
  }>;
  connectedConstituents: Array<{
    ontologicalAddress: string;
    name: string;
    locus: string;
  }>;
  connectedPods: Array<{
    id: string;
    name: string;
    topic: string;
    memberCount: number;
  }>;
  totalMeshConnections: number;
}

/**
 * Authentic Resonance Network federated positional mesh bridge.
 * Preserves the 26-position overlapping positional mesh architecture:
 * each of the individual's 26 registered planetary activations (13 Personality +
 * 13 Design) participates in its own overlapping mesh linking people, apps,
 * pods/experiments, notebook research, and native host constituents.
 */
export class SocialBridge {
  private rnStore: ResonanceNetworkStore;

  constructor(rnStore: ResonanceNetworkStore) {
    this.rnStore = rnStore;
  }

  getFederatedMesh(currentUserId: string) {
    const currentProfile = this.rnStore.getProfile(currentUserId);
    const allProfiles = this.rnStore.listProfiles();
    const peers = allProfiles
      .filter((p) => p.userId !== currentUserId)
      .map((peer) => {
        const comparison = currentProfile
          ? comparePersonalProfiles(currentProfile, peer)
          : null;
        const pSun = peer.humanDesign.personality.find((a) => a.planet === 'Sun');
        return {
          userId: peer.userId,
          name: peer.name,
          hdType: peer.humanDesign.type,
          authority: peer.humanDesign.authority,
          profile: peer.humanDesign.profile,
          incarnationCross: peer.humanDesign.incarnationCross.label,
          sunGate: pSun?.gate ?? null,
          sunLine: pSun?.line ?? null,
          dominantField: peer.dominant?.field ?? null,
          definedCentersCount: Object.values(peer.humanDesign.centers).filter((c) => c.defined).length,
          resonance: comparison
            ? {
                overall: Number(comparison.overall.toFixed(4)),
                compatibility: comparison.compatibility,
                sharedGates: comparison.sharedGates,
                electromagneticChannels: comparison.electromagneticChannels,
                electromagneticDetails: comparison.electromagneticDetails,
                topFields: comparison.fields.slice(0, 3),
                harmonyVsResonance: currentProfile ? analyzeHarmonyVsResonance(currentProfile, peer) : null,
              }
            : null,
        };
      });

    const harmonyVsResonance = currentProfile
      ? peers
          .map((peer) => {
            const hvr = peer.resonance?.harmonyVsResonance;
            if (!hvr) return null;
            return {
              peerUserId: peer.userId,
              peerName: peer.name,
              peerHdType: peer.hdType,
              harmonyCount: hvr.harmonyLinks.length,
              resonanceCount: hvr.resonanceLinks.length,
              crossLineCount: hvr.crossLineLinks.length,
              neutralityNote: hvr.principleNote,
              links: [...hvr.harmonyLinks, ...hvr.resonanceLinks, ...hvr.crossLineLinks],
            };
          })
          .filter((item): item is NonNullable<typeof item> => Boolean(item))
      : [];

    const posts: ResonanceMeshPost[] = this.rnStore.listMeshPosts();
    const pods = this.rnStore.listPods();
    const dailyLogs = this.rnStore.listDailyLogs(currentUserId);
    return {
      currentProfileRegistered: Boolean(currentProfile),
      currentProfileSummary: currentProfile
        ? {
            userId: currentProfile.userId,
            name: currentProfile.name,
            hdType: currentProfile.humanDesign.type,
            profile: currentProfile.humanDesign.profile,
            authority: currentProfile.humanDesign.authority,
          }
        : null,
      peers,
      harmonyVsResonance,
      posts,
      pods,
      dailyLogs,
    };
  }

  get26PositionOverlappingMeshes(params: {
    currentUserId: string;
    evaluatedApps: EvaluatedAppAvailability[];
    constituents: ConstituentNode[];
  }): {
    registered: boolean;
    totalPositions: number;
    uniqueGateMeshCount: number;
    overlappingGateCount: number;
    architectureNote: string;
    positions: IndividualPositionMesh[];
  } {
    const profile = this.rnStore.getProfile(params.currentUserId);
    if (!profile) {
      return {
        registered: false,
        totalPositions: 0,
        uniqueGateMeshCount: 0,
        overlappingGateCount: 0,
        architectureNote:
          'Register your birth date, exact birth time, and birthplace in Settings to instantiate your 26 overlapping positional meshes.',
        positions: [],
      };
    }

    const all26: PlanetaryActivationRecord[] = [
      ...profile.humanDesign.personality,
      ...profile.humanDesign.design,
    ];
    const allPeers = this.rnStore.listProfiles().filter((p) => p.userId !== params.currentUserId);
    const notes = this.rnStore.listNotebookEntries(params.currentUserId);
    const posts = this.rnStore.listMeshPosts();
    const pods = this.rnStore.listPods();

    // Map Gate -> list of self position keys for overlap awareness
    const selfByGate = new Map<number, string[]>();
    for (const act of all26) {
      const key = `${act.side}:${act.planet}`;
      const list = selfByGate.get(act.gate) ?? [];
      list.push(key);
      selfByGate.set(act.gate, list);
    }

    // Channel partners by gate
    const channelPartners = new Map<number, Array<{ partner: number; channelLabel: string; centers: string }>>();
    for (const ch of CHANNELS as Array<{ a: number; b: number; centerA: string; centerB: string }>) {
      const aList = channelPartners.get(ch.a) ?? [];
      aList.push({ partner: ch.b, channelLabel: `${ch.a}-${ch.b}`, centers: `${ch.centerA} ↔ ${ch.centerB}` });
      channelPartners.set(ch.a, aList);
      const bList = channelPartners.get(ch.b) ?? [];
      bList.push({ partner: ch.a, channelLabel: `${ch.a}-${ch.b}`, centers: `${ch.centerA} ↔ ${ch.centerB}` });
      channelPartners.set(ch.b, bList);
    }

    const positions: IndividualPositionMesh[] = all26.map((act, idx) => {
      const positionKey = `${act.side}:${act.planet}`;
      const gate = act.gate;
      const wheelProvenanceCode = (profile.humanDesign.gateProvenance[gate] ??
        (act.side === 'Design' ? 1 : 2)) as 1 | 2 | 3;

      const overlappingPositionsInSelf = (selfByGate.get(gate) ?? []).filter((k) => k !== positionKey);

      const connectedPeers: PositionMeshPeerLink[] = [];
      for (const peer of allPeers) {
        const peerActs = [...peer.humanDesign.personality, ...peer.humanDesign.design];
        const peerMatch = peerActs.find((pa) => pa.gate === gate);
        const peerGates = new Set(peer.humanDesign.activeGates);
        if (peerMatch) {
          const lineCls = classifyLineHarmonyOrResonance(act.line, peerMatch.line);
          connectedPeers.push({
            userId: peer.userId,
            name: peer.name,
            hdType: peer.humanDesign.type,
            relationship: 'shared-gate',
            peerGate: gate,
            peerLine: peerMatch.line,
            lineDynamics: lineCls.kind,
            linePairLabel: lineCls.pairLabel,
          });
        }
        for (const bridge of channelPartners.get(gate) ?? []) {
          if (peerGates.has(bridge.partner)) {
            const partnerAct = peerActs.find((pa) => pa.gate === bridge.partner);
            const lineCls = partnerAct ? classifyLineHarmonyOrResonance(act.line, partnerAct.line) : null;
            connectedPeers.push({
              userId: peer.userId,
              name: peer.name,
              hdType: peer.humanDesign.type,
              relationship: 'channel-bridge',
              peerGate: bridge.partner,
              peerLine: partnerAct?.line,
              lineDynamics: lineCls?.kind,
              linePairLabel: lineCls?.pairLabel,
              channelLabel: bridge.channelLabel,
              centers: bridge.centers,
            });
          }
        }
      }

      const connectedApps: IndividualPositionMesh['connectedApps'] = [];
      for (const app of params.evaluatedApps) {
        if (app.activeRelationships.some((r) => r.natalGate === gate || r.transitGate === gate)) {
          connectedApps.push({
            appId: app.appId,
            name: app.name,
            state: app.state,
            linkKind: 'active-transit-match',
          });
        } else if (
          app.nextOpeningRelationship &&
          (app.nextOpeningRelationship.natalGate === gate ||
            app.nextOpeningRelationship.transitGate === gate)
        ) {
          connectedApps.push({
            appId: app.appId,
            name: app.name,
            state: app.state,
            linkKind: 'next-window-match',
          });
        } else if (
          (Array.isArray(app.linkedGates) && app.linkedGates.includes(gate)) ||
          (Array.isArray(app.linkedCenters) && app.linkedCenters.includes(act.center))
        ) {
          connectedApps.push({
            appId: app.appId,
            name: app.name,
            state: app.state,
            linkKind: 'planet-rule-anchor',
          });
        }
      }

      const connectedLabExperiments = LAB_EXPERIMENTS.filter(
        (exp) => exp.gate === gate || exp.planet === act.planet
      ).map((exp) => ({
        id: exp.id,
        title: exp.title,
        field: exp.field,
        planet: exp.planet,
      }));

      const connectedNotebookEntries = notes
        .filter((n) => n.linkedGate === gate)
        .map((n) => ({
          id: n.id,
          title: n.title,
          section: n.section,
        }));

      const connectedPosts = posts
        .filter((p) => p.linkedGate === gate || p.authorSunGate === gate)
        .map((p) => ({
          id: p.id,
          title: p.title,
          authorName: p.authorName,
          channelTopic: p.channelTopic,
        }));

      const connectedConstituents = params.constituents
        .filter((c) => {
          const gasKey = typeof c.properties?.gasExecutionKey === 'string' ? c.properties.gasExecutionKey : '';
          return gasKey.includes(`G${gate}.`) || gasKey.includes(`G${gate}/`) || gasKey.includes(`:${gate}:`);
        })
        .slice(0, 6)
        .map((c) => ({
          ontologicalAddress: c.ontologicalAddress,
          name: c.name,
          locus: c.locus,
        }));

      const connectedPods = pods
        .filter(
          (pod) =>
            pod.anchorGate === gate ||
            pod.theme.toLowerCase().includes(act.center.toLowerCase()) ||
            pod.theme.toLowerCase().includes(`gate ${gate}`) ||
            pod.anchorGate === null
        )
        .slice(0, 4)
        .map((pod) => ({
          id: pod.id,
          name: pod.name,
          topic: pod.theme,
          memberCount: pod.members.length,
        }));

      const totalMeshConnections =
        connectedPeers.length +
        connectedApps.length +
        connectedLabExperiments.length +
        connectedNotebookEntries.length +
        connectedPosts.length +
        connectedConstituents.length +
        connectedPods.length;

      return {
        positionIndex: idx + 1,
        positionKey,
        side: act.side,
        planet: act.planet,
        gate,
        line: act.line,
        color: act.color,
        tone: act.tone,
        base: act.base,
        wheelProvenanceCode,
        center: act.center,
        keyword: act.keyword,
        hexagramName: act.hexagramName,
        zodiacSign: act.zodiacSign,
        house12: act.house12,
        house8: act.house8,
        overlappingPositionsInSelf,
        connectedPeers,
        connectedApps,
        connectedLabExperiments,
        connectedNotebookEntries,
        connectedPosts,
        connectedConstituents,
        connectedPods,
        totalMeshConnections,
      };
    });

    const overlappingGateCount = Array.from(selfByGate.values()).filter((list) => list.length > 1).length;

    return {
      registered: true,
      totalPositions: positions.length,
      uniqueGateMeshCount: selfByGate.size,
      overlappingGateCount,
      architectureNote:
        'Each of your 26 planetary activations (13 Personality + 13 Design) forms an independent overlapping positional mesh connecting people, time-gated apps, lab experiments, notes, and mounted constituents — never collapsed to a single profile score.',
      positions,
    };
  }
}
