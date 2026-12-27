import type { SceneObjectLocData } from '../../render/graphics/SceneObjectRenderer';
import type {
  SceneObjectController,
  SceneObjectFrameContext,
  SceneObjectSpec,
} from '../../render/graphics/sceneObjectTypes';
import { LocModelType } from '../../rs/config/loctype/LocModelType';
import type { Coordinate, SimulationState } from '../../types/simulation';
import { OCELLUS_KIND, OCELLUS_MAP_LEVEL, OCELLUS_QUADRANT_ORDER, type OcellusQuadrant } from './constants';
import type { OcellusGroundPiece } from './snapshot';

const IDENTITY = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

interface PlacedLoc {
  readonly locId: number;
  /** South-west tile. */
  readonly tile: Coordinate;
  readonly rotation?: number;
  readonly modelType?: LocModelType;
  readonly seqId?: number;
  readonly startTick?: number;
}

/** Well before a run opens: a scripted object of a quadrant that is long gone rests on its last frame. */
const LONG_AGO = -1000;

/** C: each quadrant's two floor slabs, where the map places them. */
const FLOOR_SLABS: Readonly<Record<OcellusQuadrant, readonly PlacedLoc[]>> = {
  northWest: [
    { locId: 62924, tile: [18, 43], rotation: 1 },
    { locId: 62925, tile: [21, 43], rotation: 2 },
  ],
  southWest: [
    { locId: 62924, tile: [21, 28], rotation: 0 },
    { locId: 62925, tile: [18, 31], rotation: 1 },
  ],
  southEast: [
    { locId: 62924, tile: [33, 31], rotation: 3 },
    { locId: 62925, tile: [33, 28], rotation: 0 },
  ],
  northEast: [
    { locId: 62925, tile: [33, 43], rotation: 3 },
    { locId: 62926, tile: [33, 44], rotation: 2 },
  ],
};

/** R: the pair of objects at each quadrant's outer corner, a floor one and a standing one with its own turn. */
const CORNERS: Readonly<Record<OcellusQuadrant, { tile: Coordinate; floor: number; standing: number }>> = {
  southWest: { tile: [22, 32], floor: 0, standing: 0 },
  northWest: { tile: [22, 50], floor: 1, standing: 3 },
  northEast: { tile: [40, 50], floor: 2, standing: 2 },
  southEast: { tile: [40, 32], floor: 3, standing: 1 },
};

const SOUTH_ARM_SEQ_ID = 15046;
const WEST_ARM_SEQ_ID = 15047;
const NORTH_ARM_SEQ_ID = 15048;
const EAST_ARM_SEQ_ID = 15049;
/** R: what is left of the arms between the quadrants once they have fallen, by south-west tile. */
const FALLEN_ARMS: readonly PlacedLoc[] = [
  { locId: 62933, tile: [30, 28], seqId: SOUTH_ARM_SEQ_ID },
  { locId: 62934, tile: [18, 40], seqId: WEST_ARM_SEQ_ID },
  { locId: 62935, tile: [30, 44], seqId: NORTH_ARM_SEQ_ID },
  { locId: 62936, tile: [34, 40], seqId: EAST_ARM_SEQ_ID },
];

/** R: the rocks across each arm, gone with either quadrant beside it. */
const ROCKS: readonly { between: readonly [OcellusQuadrant, OcellusQuadrant]; rocks: readonly PlacedLoc[] }[] = [
  {
    between: ['northEast', 'northWest'],
    rocks: [
      { locId: 62688, tile: [31, 45] },
      { locId: 62686, tile: [31, 48] },
      { locId: 62690, tile: [31, 51] },
    ],
  },
  {
    between: ['northWest', 'southWest'],
    rocks: [
      { locId: 62687, tile: [27, 41] },
      { locId: 62686, tile: [24, 41] },
      { locId: 62689, tile: [21, 41] },
    ],
  },
  {
    between: ['southWest', 'southEast'],
    rocks: [
      { locId: 62690, tile: [31, 37] },
      { locId: 62686, tile: [31, 34] },
      { locId: 62688, tile: [31, 31] },
    ],
  },
  {
    between: ['southEast', 'northEast'],
    rocks: [
      { locId: 62689, tile: [35, 41] },
      { locId: 62686, tile: [38, 41] },
      { locId: 62687, tile: [41, 41] },
    ],
  },
];

/** R: a destroyed quadrant's ruin, by south-west tile. The last quadrant is never destroyed in practice. */
const RUIN_SEQ_ID = 15030;
const RUINS: Partial<Record<OcellusQuadrant, readonly PlacedLoc[]>> = {
  northEast: [
    { locId: 62943, tile: [33, 49] },
    { locId: 62944, tile: [39, 43] },
    { locId: 62945, tile: [32, 42] },
  ],
  northWest: [
    { locId: 62940, tile: [18, 43] },
    { locId: 62941, tile: [22, 49] },
    { locId: 62942, tile: [23, 42] },
  ],
};

/** R: what his attacks leave on the floor. Named one by one so the cache trim finds them. */
const DEBRIS_LOC_ID = 62702;
const CRACK_LOC_ID = 62703;
const CRACK_END_LOC_ID = 62704;
const GROUND_LOCS: Readonly<Record<OcellusGroundPiece['kind'], number>> = {
  debris: DEBRIS_LOC_ID,
  crack: CRACK_LOC_ID,
  crackEnd: CRACK_END_LOC_ID,
};
/** R: a crack plays this on the tick before it goes. */
const CRACK_FADE_SEQ_ID = 14938;

/** The map's own copies of what this file draws, and the arms, the middle and the Blade, all gone in phase 3. */
export const OCELLUS_HIDDEN_LOC_IDS = [
  62706, 62894, 62895, 62924, 62925, 62926, 62927, 62928, 62950, 62951, 62954, 62955,
] as const;

function spec(name: string, loc: PlacedLoc): SceneObjectSpec<SceneObjectLocData> {
  const { locId, tile, rotation = 0, modelType = LocModelType.NORMAL, seqId = -1, startTick } = loc;
  const id = `ocellus-${name}-${locId}-${tile[0]}-${tile[1]}`;
  return {
    id,
    meshId: id,
    materialId: 'osrs-npc',
    modelMatrix: IDENTITY(),
    lifecycle: { kind: 'sync' },
    classification: 'sceneMesh',
    data: {
      kind: 'loc',
      locId,
      modelType,
      rotation,
      seqId,
      localX: tile[0],
      localY: tile[1],
      level: OCELLUS_MAP_LEVEL,
      ...(startTick === undefined ? {} : { animationStartTick: startTick }),
    },
  };
}

function groundSpec(piece: OcellusGroundPiece, tick: number): SceneObjectSpec<SceneObjectLocData> {
  const fading = piece.kind !== 'debris' && tick >= piece.untilTick - 1;
  return spec(`${piece.kind}-${piece.fromTick}${fading ? '-fading' : ''}`, {
    locId: GROUND_LOCS[piece.kind],
    tile: piece.tile,
    // The game turns each piece; which way is not recorded, so each tile has a fixed turn (policy 6).
    rotation: (piece.tile[0] * 7 + piece.tile[1] * 13) % 4,
    modelType: LocModelType.FLOOR_DECORATION,
    ...(fading ? { seqId: CRACK_FADE_SEQ_ID, startTick: piece.untilTick - 1 } : {}),
  });
}

/** Phase 3's room from the snapshot: the standing quadrants, the ruins, the rocks, and what his attacks leave. */
export class OcellusSceneObjectController implements SceneObjectController<SimulationState, SceneObjectLocData> {
  consumeEvents(): void {}

  update(context: SceneObjectFrameContext<SimulationState>): readonly SceneObjectSpec<SceneObjectLocData>[] {
    const snapshot = context.state.encounter;
    if (snapshot.kind !== OCELLUS_KIND) return [];
    const destroyed = new Set(snapshot.state.destroyed);
    const standing = OCELLUS_QUADRANT_ORDER.filter((quadrant) => !destroyed.has(quadrant));
    return [
      ...standing.flatMap((quadrant) => {
        const { tile, floor, standing: turn } = CORNERS[quadrant];
        return [
          ...FLOOR_SLABS[quadrant].map((loc) => spec('slab', loc)),
          spec('corner', { locId: 62894, tile, rotation: floor, modelType: LocModelType.FLOOR_DECORATION }),
          spec('corner', { locId: 62895, tile, rotation: turn }),
        ];
      }),
      ...snapshot.state.destroyed.flatMap((quadrant) =>
        (RUINS[quadrant] ?? []).map((loc) => spec('ruin', { ...loc, seqId: RUIN_SEQ_ID, startTick: LONG_AGO })),
      ),
      ...FALLEN_ARMS.map((loc) => spec('arm', { ...loc, startTick: LONG_AGO })),
      ...ROCKS.filter(({ between }) => between.every((quadrant) => !destroyed.has(quadrant))).flatMap(({ rocks }) =>
        rocks.map((loc) => spec('rock', { ...loc, modelType: LocModelType.FLOOR_DECORATION })),
      ),
      ...snapshot.visuals.ground.map((piece) => groundSpec(piece, context.state.currentTick)),
    ];
  }
}
