import type {
  CalculatedPersonalProfile,
  ResonanceMeshPost,
  ResonanceNetworkStore,
} from '../resonance-network/nodeRuntimeBridge.ts';
import { comparePersonalProfiles } from '../resonance-network/nodeRuntimeBridge.ts';

/**
 * Authentic Resonance Network federated positional mesh bridge.
 * Replaces fictional creator archetypes and arbitrary 8-dimensional vectors
 * with real registered personal profiles and original ConsciousnessEngine /
 * HumanDesignEngine positional resonance matching.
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
              }
            : null,
        };
      });

    const posts: ResonanceMeshPost[] = this.rnStore.listMeshPosts();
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
      posts,
    };
  }
}
