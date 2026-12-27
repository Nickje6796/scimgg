import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { OlmSide } from '../../../../encounters/greatOlm/constants';
import type { ObjTypeLoader } from '../../../../rs/config/objtype/ObjTypeLoader';
import { REAL_CACHE_TEST_TIMEOUT_MS } from '../../../../test/helpers/real-cache';
import { itemStatsAvailable, loadItemStats, plainEngineFor, saveArena } from '../../../__tests__/testEngine';
import { TrainingDriver } from '../../../driver';
import type { Sample, Tech } from '../../../model';
import { variationsOf, walkTo } from '../../../tech';
import { ATTACK, attackedHand, attackingHand, handSpecial, headAction, olmState, standsOn } from '../binding';
import meleeRecover from '../melee-recover.tech';
import { type Spot, tickOf, tileOf } from '../meleeHand';
import { lostRound, SLIP_ROUND, slippedRounds } from '../meleeRecover';

/**
 * The way back into the 4:1, played by its rule alone from every tick of a round, after each kind of slip, in three
 * fights and on both walls. The hits after the special come on time in every fight but the ones whose special is the
 * portal, which takes the learner off Thumb. The skips miss only when Lightning binds them, when the hit on 5 missed (he
 * then looks away on 8), or when Olm still looked to the middle on the special (after a click that came too early).
 */

const WITH_ITEM_STATS = itemStatsAvailable();
let itemStats: ObjTypeLoader;
beforeAll(async () => {
  if (WITH_ITEM_STATS) itemStats = await loadItemStats();
}, REAL_CACHE_TEST_TIMEOUT_MS);

let restoreArena: () => void = () => {};
beforeEach(() => {
  restoreArena = saveArena();
});
afterEach(() => restoreArena());

/** The rule played from `through`; ticks counted from the special that was the cue. */
function recover(seed: number, at: number, by: number, through: number, side: OlmSide) {
  const situation = { ...lostRound({ seed, at, by, through }, side), prefix: [], throughTick: 0 };
  const tech = { id: 'proof', situation } as unknown as Tech;
  const driver = new TrainingDriver(plainEngineFor(tech, itemStats));
  driver.applySituation(tech);
  const last = tickOf(through, SLIP_ROUND);
  const slip = slippedRounds(at, by, last, side);
  const go = (spot: Spot) => driver.apply(walkTo(tileOf(spot, side)));
  const hits: number[] = [];
  const skips: number[] = [];
  let cue: number | null = null;
  let portal = false;
  let held = false;
  let middle = false;
  let early = false;
  let sample: Sample | null = null;
  for (let tick = 1; tick <= last + 60 && (cue === null || tick - cue <= 17); tick++) {
    if (tick <= last) for (const each of slip) if (each.beforeTick === tick) driver.apply(each.input);
    if (tick > last + 1 && sample !== null) {
      if (cue === null) {
        if (!standsOn(sample, tileOf('rightSide', side))) go('rightSide');
        else if (handSpecial(sample)) {
          cue = tick - 1;
          middle = olmState(sample)?.headDirection === 'MIDDLE';
          go('thumb');
        } else if (!attackingHand(sample)) driver.apply(ATTACK);
      } else {
        const t = tick - cue;
        if (t === 5 || t === 12 || t === 16) driver.apply(ATTACK);
        if (t === 10) go('midSkip');
        if (t === 14) go('rightSide');
      }
    }
    sample = driver.advance();
    if (sample === null || cue === null) continue;
    if ((olmState(sample)?.portals.length ?? 0) > 0) portal = true;
    if (sample.walkHeld) held = true;
    if (attackedHand(sample) !== null) hits.push(tick - cue);
    if (headAction(sample) === 'turn') {
      skips.push(tick - cue);
      if (tick - cue === 8) early = true;
    }
  }
  return { hits, skips, portal, held, middle, early };
}

const SLIPS = [
  [5, -1],
  [5, 1],
  [5, 2],
  [5, 3],
  [10, 1],
  [10, 3],
  [12, 2],
  [14, -1],
  [14, 1],
  [16, 2],
  [18, 2],
] as const;

describe.skipIf(!WITH_ITEM_STATS)('back into the 4:1', () => {
  describe.each(['east', 'west'] as const)('on the %s wall', (side) => {
    it.each([1, 2, 3])('from every tick of a round, after every slip (fight %i)', (seed) => {
      const wrong: string[] = [];
      let clean = 0;
      for (const [at, by] of SLIPS) {
        for (let through = at + Math.max(by, 0) + 1; through < at + 17; through++) {
          const got = recover(seed, at, by, through, side);
          if (got.portal) continue;
          const skipped = got.skips.includes(12) && got.skips.includes(16);
          if (got.hits.join() !== '5,9,13,17' || !(skipped || got.held || got.middle || got.early)) {
            wrong.push(`slip ${at} by ${by}, from ${through}: hits ${got.hits}, turns ${got.skips}`);
          }
          if (skipped) clean++;
        }
      }
      expect(wrong).toEqual([]);
      expect(clean).toBeGreaterThan(70);
    }, 30_000);
  });

  it("the lesson's moments are one on each tick of the round", () => {
    const starts = variationsOf(meleeRecover).map((world) => world.situation.throughTick - tickOf(0, SLIP_ROUND));
    expect(new Set(starts.map((t) => t % 16)).size).toBe(16);
  });
});
