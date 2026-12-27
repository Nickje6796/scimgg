import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { OlmSide } from '../../../../encounters/greatOlm/constants';
import type { ObjTypeLoader } from '../../../../rs/config/objtype/ObjTypeLoader';
import { REAL_CACHE_TEST_TIMEOUT_MS } from '../../../../test/helpers/real-cache';
import { itemStatsAvailable, loadItemStats, plainEngineFor, saveArena } from '../../../__tests__/testEngine';
import { TrainingDriver } from '../../../driver';
import type { Sample, TakeInput, Tech } from '../../../model';
import { variationsOf, walkTo } from '../../../tech';
import { ATTACK_MAGE_HAND, attackingHand, headAction, MAGE_HAND, standsOn } from '../binding';
import mageRecover from '../mage-recover.tech';
import { facing, hitMageHand, lapTick, type MageSpot, mageTile } from '../mageHand';
import { type LostMoment, lostSituation, slippedLaps } from '../mageRecover';

/**
 * The way back into the 3:0, played by its rule alone from every tick of a lap, after each kind of slip, in three
 * fights and on both walls: the first hit comes four ticks after Olm's move and he does not attack in the lap after it.
 * The fights that go otherwise are the ones in which one of his attacks holds the player in place.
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

/** The rule: Side, then in on his next move; after that the lap, read from his head. */
function player(side: OlmSide) {
  let wentIn: number | null = null;
  const go = (spot: MageSpot): TakeInput[] => [walkTo(mageTile(spot, side))];
  const answer = (sample: Sample): TakeInput[] => {
    const on = (spot: MageSpot) => standsOn(sample, mageTile(spot, side));
    if (wentIn === null) {
      if (!on('side')) return go('side');
      if (headAction(sample) === null) return [];
      wentIn = sample.tick;
      return go('pinky');
    }
    if (hitMageHand(sample)) {
      if (facing(sample) === 'RIGHT') return go('mageMid');
      return go(facing(sample) === 'LEFT' ? 'mageBack' : 'mageFar');
    }
    if (on('mageFar')) return go('mageBack');
    if (attackingHand(sample, MAGE_HAND)) return [];
    return on('pinky') || on('mageMid') || on('mageBack') ? [ATTACK_MAGE_HAND] : [];
  };
  return { answer, wentIn: () => wentIn };
}

/** What came of it: ticks counted from Olm's move that was the cue. */
function recover(moment: Omit<LostMoment, 'name' | 'cue'>, side: OlmSide) {
  const situation = { ...lostSituation({ ...moment, name: '', cue: 0 }, side), prefix: [], throughTick: 0 };
  const tech = { id: 'proof', situation } as unknown as Tech;
  const driver = new TrainingDriver(plainEngineFor(tech, itemStats));
  driver.applySituation(tech);
  const slip = lostSituation({ ...moment, name: '', cue: 0 }, side).prefix;
  const rule = player(side);
  let sample: Sample | null = null;
  const hits: number[] = [];
  const attacks: number[] = [];
  let splashed = false;
  let held = false;
  for (let tick = 1; tick <= moment.through + 45; tick++) {
    if (tick <= moment.through) for (const each of slip) if (each.beforeTick === tick) driver.apply(each.input);
    if (tick > moment.through + 1 && sample !== null) for (const input of rule.answer(sample)) driver.apply(input);
    sample = driver.advance();
    const cue = rule.wentIn();
    if (sample === null || cue === null) continue;
    if (sample.walkHeld) held = true;
    if (hitMageHand(sample)) hits.push(tick - cue);
    if (hits.length > 0 && tick - cue > 4 && headAction(sample) === 'attack') attacks.push(tick - cue);
    if (tick - cue === 8) splashed = facing(sample) === 'MIDDLE';
    if (hits.length === 3) break;
  }
  return { cue: (rule.wentIn() ?? Number.NaN) - moment.through, hits, attacks, splashed, held };
}

const SLIPS = [
  [0, -1],
  [0, 1],
  [0, 2],
  [1, 1],
  [2, 1],
  [3, 1],
  [4, 2],
  [5, 1],
  [6, 1],
  [6, 3],
] as const;

describe.skipIf(!WITH_ITEM_STATS)('back into the 3:0', () => {
  describe.each(['east', 'west'] as const)('on the %s wall', (side) => {
    it.each([1, 2, 3])('from every tick of a lap, after every slip (fight %i)', (seed) => {
      const wrong: string[] = [];
      let played = 0;
      let stopped = 0;
      for (const [from, by] of SLIPS) {
        for (let through = lapTick(4); through < lapTick(24); through++) {
          const got = recover({ seed, from, by, through }, side);
          played++;
          const wanted = got.splashed ? [4, 8, 16] : [4, 8, 12];
          if (got.hits.join() === wanted.join() && got.attacks.length === 0) continue;
          if (got.held) stopped++;
          else {
            wrong.push(`slip ${from} by ${by}, from tick ${through}: hits ${got.hits}, attacks ${got.attacks}`);
          }
        }
      }
      expect(played).toBe(SLIPS.length * 20);
      expect(wrong).toEqual([]);
      expect(stopped).toBeLessThan(15);
    }, 30_000);
  });

  it("the lesson's moments are one on each tick of the lap, and Olm's own clock is on every phase", () => {
    const starts = variationsOf(mageRecover).map((world) => world.situation.throughTick + 1 - lapTick(0));
    expect(new Set(starts.map((t) => t % 12)).size).toBe(12);
    expect(slippedLaps(0, 0).map((each) => each.beforeTick)[0]).toBe(lapTick(0));
  });
});
