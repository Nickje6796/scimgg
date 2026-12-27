import type { GreatOlmPublicState } from './snapshot';

/**
 * Olm's 16-tick cycle for the tracker: he acts on 4, 8, 12 and 16, by the numbering the training lessons
 * and the facts spec use.
 */
export const CYCLE_LENGTH = 16;
const STEP_TICKS = 4;

/** What he does on 4, 8, 12 and 16 while the player is in his view. */
export const CYCLE_STEPS = ['Attack', 'Nothing', 'Attack', 'Special'] as const;

/** Where he stands now, 1 to 16; null in a recording that does not say. */
export function cycleTickOf(state: Pick<GreatOlmPublicState, 'cycleStep' | 'nextStepIn'>): number | null {
  if (state.nextStepIn === undefined) return null;
  const t = STEP_TICKS * (state.cycleStep + 1) - state.nextStepIn;
  return ((t + CYCLE_LENGTH - 1) % CYCLE_LENGTH) + 1;
}

/**
 * Whether a hit belongs on cycle tick `t`: in the 4:1 on the tick after he acts, and with the mage hand up, in the
 * 3:0, on the very tick he acts.
 */
export const hitBelongsOn = (t: number, mageHandUp: boolean): boolean => t % STEP_TICKS === (mageHandUp ? 0 : 1);

/** The player's last hits, by the cycle tick they fell on. */
export interface HitTrail {
  readonly tick: number;
  readonly nextAttackTick: number;
  readonly hits: readonly { readonly tick: number; readonly at: number }[];
}

/** `trail` one tick on: an attack is the weapon's delay starting anew. A jump in the clock starts over. */
export function followHits(trail: HitTrail | null, tick: number, nextAttackTick: number, at: number | null): HitTrail {
  if (trail !== null && trail.tick === tick) return trail;
  if (trail === null || tick !== trail.tick + 1) return { tick, nextAttackTick, hits: [] };
  const attacked = at !== null && nextAttackTick > trail.nextAttackTick && nextAttackTick - tick >= STEP_TICKS;
  const recent = trail.hits.filter((hit) => tick - hit.tick < CYCLE_LENGTH);
  return { tick, nextAttackTick, hits: attacked ? [...recent, { tick, at }] : recent };
}
