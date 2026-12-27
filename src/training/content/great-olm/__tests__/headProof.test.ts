import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ObjTypeLoader } from '../../../../rs/config/objtype/ObjTypeLoader';
import { REAL_CACHE_TEST_TIMEOUT_MS } from '../../../../test/helpers/real-cache';
import { itemStatsAvailable, loadItemStats, plainEngineFor, saveArena } from '../../../__tests__/testEngine';
import { TrainingDriver } from '../../../driver';
import type { Tech } from '../../../model';
import { attackedHand, HEAD, headAction, olmSituation, olmState } from '../binding';
import { headCycleTick, headLaps, headTile } from '../headPhase';

/**
 * The Head Phase lap over many fights, on both walls: every shot is on its tick whatever Olm rolls, and without a Flame
 * Wall in the way no crystal aimed at the player lands on them and he attacks once a lap, wherever his cycle is.
 */
const FIGHTS = 40;
const LAST = 104;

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

function play(seed: number, side: 'east' | 'west') {
  const situation = olmSituation({
    side,
    gear: 'bow',
    start: headTile('rightSide', side),
    encounterSeed: seed,
    combatSeed: seed,
    throughTick: 0,
  });
  const lesson = { id: 'proof', situation } as unknown as Tech;
  const driver = new TrainingDriver(plainEngineFor(lesson, itemStats));
  driver.applySituation(lesson);
  const inputs = headLaps(LAST, side);
  const run = { shots: [] as number[], attacks: [] as number[], aimed: [] as number[], random: 0, wall: false };
  for (let tick = 1; tick <= LAST; tick++) {
    // The first shot is on 5: before it the player only stands on Right Side.
    for (const each of inputs) if (each.beforeTick === tick) driver.apply(each.input);
    const sample = driver.advance();
    if (sample === null) throw new Error(`seed ${seed} stopped on tick ${tick}`);
    expect(headCycleTick(sample)).toBe(((tick - 1) % 16) + 1);
    if (attackedHand(sample, HEAD) !== null) run.shots.push(tick);
    if (headAction(sample) === 'attack') run.attacks.push(tick);
    if ((olmState(sample)?.flameWalls ?? []).length > 0) run.wall = true;
    for (const hit of sample.state.damageHistory) {
      if (hit.tick !== tick || hit.source !== 'OlmFallingCrystal') continue;
      if (tick % 4 === 0) run.aimed.push(tick);
      else run.random++;
    }
  }
  return run;
}

describe.skipIf(!WITH_ITEM_STATS)('the Head Phase lap', () => {
  for (const side of ['east', 'west'] as const) {
    it(
      `keeps four shots a lap and leaves every aimed crystal behind (${side})`,
      () => {
        let clear = 0;
        for (let seed = 1; seed <= FIGHTS; seed++) {
          const run = play(seed, side);
          expect(run.shots).toEqual(Array.from({ length: 20 }, (_, index) => 5 + 5 * index));
          if (run.wall) continue;
          clear++;
          expect(run.aimed).toEqual([]);
          expect(run.attacks).toEqual([8, 28, 48, 68, 88]);
        }
        expect(clear).toBeGreaterThanOrEqual(FIGHTS / 2);
      },
      REAL_CACHE_TEST_TIMEOUT_MS,
    );
  }
});
