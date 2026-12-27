import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { OlmSide } from '../../../../encounters/greatOlm/constants';
import type { ObjTypeLoader } from '../../../../rs/config/objtype/ObjTypeLoader';
import { REAL_CACHE_TEST_TIMEOUT_MS } from '../../../../test/helpers/real-cache';
import { itemStatsAvailable, loadItemStats, plainEngineFor, saveArena } from '../../../__tests__/testEngine';
import { TrainingDriver } from '../../../driver';
import type { Tech, Tile } from '../../../model';
import { walkTo } from '../../../tech';
import { ATTACK, attackedHand, attackingHand, handSpecial, olmState, standsOn } from '../binding';
import { type Spot, tileOf } from '../meleeHand';
import { portalSituation } from '../portal';

/**
 * The portal in the 4:1 on random tiles and both walls: clicked as soon as it shows it is reached in time but from the
 * far corner, and from there Right Side and the next special always give the hits back.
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

function play(seed: number, side: OlmSide) {
  const tech = { id: 'proof', situation: portalSituation(seed, side) } as unknown as Tech;
  const driver = new TrainingDriver(plainEngineFor(tech, itemStats));
  driver.applySituation(tech);
  const cast = tech.situation.throughTick + 1;
  const go = (spot: Spot) => driver.apply(walkTo(tileOf(spot, side)));
  let portal: Tile | null = null;
  let onIt = false;
  let cue: number | null = null;
  const hits: number[] = [];
  let sample = driver.advance();
  for (let offset = 1; offset <= 60 && sample !== null && (cue === null || offset - cue <= 17); offset++) {
    const open = olmState(sample)?.portals[0];
    if (portal === null && open !== undefined) {
      portal = [open.x, open.y];
      driver.apply(walkTo(portal));
    }
    if (offset === 8) onIt = portal !== null && standsOn(sample, portal);
    if (offset > 8) {
      if (cue !== null) {
        const t = offset - cue;
        if (t === 5 || t === 12 || t === 16) driver.apply(ATTACK);
        if (t === 10) go('midSkip');
        if (t === 14) go('rightSide');
      } else if (!standsOn(sample, tileOf('rightSide', side))) go('rightSide');
      else if (handSpecial(sample)) {
        cue = offset - 1;
        go('thumb');
      } else if (!attackingHand(sample)) driver.apply(ATTACK);
    }
    sample = driver.advance();
    if (sample !== null && cue !== null && attackedHand(sample) !== null) hits.push(sample.tick - cast - cue);
  }
  return { portal, onIt, cue, hits };
}

describe.skipIf(!WITH_ITEM_STATS)('the portal in the 4:1', () => {
  it.each(['east', 'west'] as const)('is reached in time, and the next special gives the round back (%s)', (side) => {
    const plays = Array.from({ length: 40 }, (_, index) => play(index + 1, side));
    expect(new Set(plays.map(({ portal }) => portal?.join())).size).toBeGreaterThan(25);
    for (const { portal, onIt, cue, hits } of plays) {
      const away = Math.max(
        ...(portal ?? [99, 99]).map((value, axis) => Math.abs(value - tileOf('thumb', side)[axis])),
      );
      expect(onIt, `portal ${portal}`).toBe(away <= 10);
      expect([16, 32]).toContain(cue);
      expect(hits).toEqual([5, 9, 13, 17]);
    }
  });
});
