import type { ArenaConfig } from '../../core/arena/ArenaConfig';
import { OCELLUS_SIZE } from '../../npcs/ocellus/constants';
import type { Coordinate } from '../../types/simulation';
import { OCELLUS_ISLANDS, OCELLUS_QUADRANT_ORDER, type OcellusQuadrant } from './constants';

type Direction = readonly [number, number];

const key = ([x, y]: Coordinate): string => `${x},${y}`;

/** The quadrant whose rectangle holds `tile`; its walkable floor is the arena's to say. */
export function ocellusQuadrantAt([x, y]: Coordinate): OcellusQuadrant | null {
  for (const quadrant of OCELLUS_QUADRANT_ORDER) {
    const { minX, maxX, minY, maxY } = OCELLUS_ISLANDS[quadrant];
    if (x >= minX && x <= maxX && y >= minY && y <= maxY) return quadrant;
  }
  return null;
}

/** The room's floor less the arms between the quadrants: four islands no walk joins. */
export function ocellusArena(base: ArenaConfig): ArenaConfig {
  if (base.walkableTiles === null) return base;
  const walkableTiles = new Set<string>();
  for (const tile of base.walkableTiles) {
    const [x, y] = tile.split(',').map(Number);
    if (ocellusQuadrantAt([x, y]) !== null) walkableTiles.add(tile);
  }
  return { ...base, walkableTiles };
}

/**
 * R: the octagon of plane 1's floor. The island rows it narrows are the outer four north (49 to 52) and the outer
 * seven south (29 to 36), each edge a diagonal. Effects are laid on these tiles whatever arena the engine runs on.
 */
export function isOcellusFloor([x, y]: Coordinate): boolean {
  const fromMiddle = Math.abs(x - 31);
  const halfWidth = Math.min(12, y > 41 ? 57 - y : y - 25);
  return fromMiddle <= halfWidth;
}

export function ocellusIslandTiles(quadrant: OcellusQuadrant): Coordinate[] {
  const { minX, maxX, minY, maxY } = OCELLUS_ISLANDS[quadrant];
  const tiles: Coordinate[] = [];
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) if (isOcellusFloor([x, y])) tiles.push([x, y]);
  }
  return tiles;
}

export function isUnderOcellus(southWest: Coordinate, [x, y]: Coordinate): boolean {
  const dx = x - southWest[0];
  const dy = y - southWest[1];
  return dx >= 0 && dx < OCELLUS_SIZE && dy >= 0 && dy < OCELLUS_SIZE;
}

/** The way he sweeps: from his middle tile to the player's, to the nearest eighth. South with the player on it. */
export function ocellusSweepDirection(southWest: Coordinate, player: Coordinate): Direction {
  const dx = player[0] - (southWest[0] + 1);
  const dy = player[1] - (southWest[1] + 1);
  if (dx === 0 && dy === 0) return [0, -1];
  const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
  return [Math.round(Math.cos(angle)), Math.round(Math.sin(angle))];
}

/**
 * The sweep's tiles in the order it runs over them, one ring a step out from him: three abreast from the side he
 * faces, or, faced at a corner, the corner's diagonal with the tile on each side of it.
 */
export function ocellusSweepRings(
  southWest: Coordinate,
  [dx, dy]: Direction,
  quadrant: OcellusQuadrant,
): Coordinate[][] {
  const floor = new Set(ocellusIslandTiles(quadrant).map(key));
  const [middleX, middleY] = [southWest[0] + 1, southWest[1] + 1];
  const rings: Coordinate[][] = [];
  for (let step = 2; ; step++) {
    const [tipX, tipY] = [middleX + dx * step, middleY + dy * step];
    const ring: Coordinate[] =
      dx !== 0 && dy !== 0
        ? [
            [tipX, tipY],
            [tipX - dx, tipY],
            [tipX, tipY - dy],
          ]
        : [-1, 0, 1].map((side): Coordinate => [tipX + (dx === 0 ? side : 0), tipY + (dy === 0 ? side : 0)]);
    const onFloor = ring.filter((tile) => floor.has(key(tile)));
    if (onFloor.length === 0) return rings;
    rings.push(onFloor);
  }
}

/** R: a crack band takes the tiles whose middles are within this of the line from him through the player. */
const INSOLENCE_HALF_WIDTH = 0.9;

/** One Insolence swing's tiles, ring by ring out from his footprint, along the line from his middle to the player. */
export function ocellusInsolenceRings(
  southWest: Coordinate,
  player: Coordinate,
  quadrant: OcellusQuadrant,
): Coordinate[][] {
  const middle: Coordinate = [southWest[0] + 1, southWest[1] + 1];
  let aim: Direction = [player[0] - middle[0], player[1] - middle[1]];
  if (aim[0] === 0 && aim[1] === 0) aim = [0, -1];
  const length = Math.hypot(aim[0], aim[1]);
  const rings: Coordinate[][] = [];
  for (const tile of ocellusIslandTiles(quadrant)) {
    const [dx, dy] = [tile[0] - middle[0], tile[1] - middle[1]];
    const ring = Math.max(Math.abs(dx), Math.abs(dy)) - 2;
    const ahead = dx * aim[0] + dy * aim[1] > 0;
    if (ring < 0 || !ahead || Math.abs(dx * aim[1] - dy * aim[0]) / length > INSOLENCE_HALF_WIDTH) continue;
    while (rings.length <= ring) rings.push([]);
    rings[ring].push(tile);
  }
  return rings.filter((ring) => ring.length > 0);
}

/** The game's orientation of a direction: 0 south, 512 west, 1024 north, 1536 east. */
export function ocellusOrientation(dx: number, dy: number): number {
  return (Math.round((Math.atan2(-dx, -dy) * 1024) / Math.PI) + 2048) % 2048;
}
