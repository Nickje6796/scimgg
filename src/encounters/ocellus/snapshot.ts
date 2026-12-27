import type { Coordinate } from '../../types/simulation';
import type { OcellusQuadrant } from './constants';

export type OcellusSpecial = 'spin' | 'untether' | 'insolence';
export type OcellusAction = 'melee' | 'voidShot' | 'sweep' | OcellusSpecial;

/** Phase 3's public per-tick payload: plain, readonly and `structuredClone`-safe. */
export interface OcellusPublicState {
  readonly quadrant: OcellusQuadrant;
  /** Quadrants destroyed before this one. */
  readonly destroyed: readonly OcellusQuadrant[];
  /** What he started last, and when. Null before his first attack. */
  readonly lastAction: { readonly kind: OcellusAction; readonly tick: number } | null;
  readonly next: { readonly kind: 'standard' | 'sweep' | OcellusSpecial; readonly tick: number };
  /** The special under way, until his next action. */
  readonly special: { readonly kind: OcellusSpecial; readonly startTick: number } | null;
  /** Melee cannot reach him: he floats (Untether). */
  readonly airborne: boolean;
  /** The last tick he took the player's prayer down, or null. */
  readonly severedTick: number | null;
}

export interface OcellusGroundPiece {
  readonly kind: 'debris' | 'crack' | 'crackEnd';
  readonly tile: Coordinate;
  readonly fromTick: number;
  readonly untilTick: number;
}

export interface OcellusVisuals {
  readonly ground: readonly OcellusGroundPiece[];
  /** Void Spin rubble on its way down: it hits a player whose tile at the end of the tick before `landTick` is this. */
  readonly rubble: readonly { readonly tile: Coordinate; readonly landTick: number }[];
  /** Untether's open pools: they catch a player whose tile at the end of the tick before `catchTick` is one of these. */
  readonly pools: readonly { readonly tiles: readonly Coordinate[]; readonly catchTick: number }[];
}
