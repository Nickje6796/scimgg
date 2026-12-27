import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { OlmSide } from '../../../../encounters/greatOlm/constants';
import type { ObjTypeLoader } from '../../../../rs/config/objtype/ObjTypeLoader';
import { REAL_CACHE_TEST_TIMEOUT_MS } from '../../../../test/helpers/real-cache';
import { itemStatsAvailable, loadItemStats, plainEngineFor, saveArena } from '../../../__tests__/testEngine';
import { TrainingDriver } from '../../../driver';
import type { Tech } from '../../../model';
import { walkTo } from '../../../tech';
import { ATTACK, acidDrips, acidHits, attackedHand, cycleTick, headAction, olmSituation } from '../binding';
import { intoRhythm, type Spot, tickOf, tileOf } from '../meleeHand';

/**
 * Acid Step against standing on Thumb, through a whole Acid Drip, in every fight of `SEEDS` whose drip comes by the
 * fourth full round, on both walls: no hit is lost, a third of the acid is, and Olm turns on the same ticks. After a miss
 * on the first hit he felt none on the hand, so he turns to the middle on 8 and attacks on 12 either way.
 */
const SEEDS = [1, 6, 7, 10, 11, 13, 14, 15, 20];
const LAST = tickOf(3, 4);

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

/** Ticks count from Olm's cycle, on: 4 is the cast. Null when no drip came. */
function through(seed: number, side: OlmSide, step: boolean) {
  const situation = olmSituation({
    side,
    start: tileOf('rightSide', side),
    encounterSeed: seed,
    combatSeed: seed,
    throughTick: 0,
  });
  const lesson = { id: 'proof', situation } as unknown as Tech;
  const driver = new TrainingDriver(plainEngineFor(lesson, itemStats));
  driver.applySituation(lesson);
  // Piety, which a situation with a prefix puts up itself.
  const [piety] = olmSituation({
    start: tileOf('rightSide', side),
    encounterSeed: seed,
    combatSeed: seed,
    throughTick: 1,
  }).prefix;
  driver.apply(piety.input);
  const rhythm = intoRhythm(LAST, side);
  const walks: Partial<Record<number, Spot>> = {
    ...(step ? { 6: 'acidStep', 22: 'acidStep' } : {}),
    10: 'midSkip',
    14: 'rightSide',
    18: 'thumb',
    26: 'midSkip',
    30: 'rightSide',
  };
  const hits: number[] = [];
  const acid: number[] = [];
  const turns: number[] = [];
  let cast: number | null = null;
  for (let tick = 1; cast !== null ? tick - cast <= 26 : tick <= LAST; tick++) {
    const t = cast === null ? 0 : tick - cast + 4;
    if (cast === null) for (const each of rhythm) if (each.beforeTick === tick) driver.apply(each.input);
    const to = walks[t];
    if (to !== undefined) driver.apply(walkTo(tileOf(to, side)));
    if (t === 5 || (t > 0 && t % 4 === 0)) driver.apply(ATTACK);
    const sample = driver.advance();
    if (sample === null) return null;
    if (cast === null) {
      if (!acidDrips(sample)) continue;
      cast = tick;
      expect(cycleTick(sample)).toBe(4);
      continue;
    }
    if (attackedHand(sample) !== null) hits.push(t);
    if (headAction(sample) === 'turn') turns.push(t);
    if (acidHits(sample, 1).length > 0) acid.push(t);
  }
  return cast === null ? null : { hits, acid, turns };
}

describe.skipIf(!WITH_ITEM_STATS)('Acid Step', () => {
  for (const side of ['east', 'west'] as const) {
    it(
      `keeps every hit through a drip, with a third less acid (${side})`,
      () => {
        let played = 0;
        for (const seed of SEEDS) {
          const stepped = through(seed, side, true);
          const stood = through(seed, side, false);
          if (stepped === null || stood === null) continue;
          played++;
          for (const fight of [stepped, stood]) expect(fight.hits).toEqual([5, 9, 13, 17, 21, 25, 29]);
          expect(stood.acid).toEqual([6, 7, 8, 9, 10, 13, 14, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 30]);
          expect(stepped.acid).toEqual([6, 10, 13, 14, 17, 18, 19, 20, 21, 22, 26, 30]);
          // After a miss from Thumb Olm looks away early, step or no step: that costs the skip after it, never a hit.
          expect(stepped.turns).toEqual(stood.turns);
          for (const [skip, early] of [
            [12, 8],
            [28, 24],
          ])
            expect(stepped.turns.includes(skip)).toBe(!stepped.turns.includes(early));
        }
        expect(played).toBeGreaterThanOrEqual(6);
      },
      REAL_CACHE_TEST_TIMEOUT_MS,
    );
  }
});
