import { OCELLUS_NPC_ID, OCELLUS_SEQS, OCELLUS_SPOTANIMS } from '../../npcs/ocellus/constants';
import type { AuthoredEncounterRenderConfig } from '../../render/scene/encounterRenderConfig';
import { OCELLUS_HIDDEN_LOC_IDS, OcellusSceneObjectController } from './sceneObjects';

const { idle, walk, ...attackClips } = OCELLUS_SEQS;

/**
 * Drawn by the common scene from the cache: map square 64_88 less the floor phase 3 takes away, the quadrants
 * (`sceneObjects.ts`), and the clips, projectile and graphics the encounter cues as `encounter_visual`.
 */
export const OCELLUS_RENDER_CONFIG: AuthoredEncounterRenderConfig = {
  // R: the room's floor and walls are on plane 1, with scenery on every plane round it.
  locRender: { bounds: null, levels: [0, 1, 2, 3], excludedLocIds: OCELLUS_HIDDEN_LOC_IDS },
  spotAnimIds: Object.values(OCELLUS_SPOTANIMS),
  preloadNpcTypes: [{ npcTypeId: OCELLUS_NPC_ID, idleSeqId: idle, walkSeqId: walk, attackClips }],
  createSceneObjectController: () => new OcellusSceneObjectController(),
};
