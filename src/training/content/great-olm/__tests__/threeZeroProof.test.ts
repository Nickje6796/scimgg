import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getPresetById } from '../../../../data/tilePackPresets';
import { isOlmMainFloorTile } from '../../../../encounters/greatOlm/constants';
import type { ObjTypeLoader } from '../../../../rs/config/objtype/ObjTypeLoader';
import { REAL_CACHE_TEST_TIMEOUT_MS } from '../../../../test/helpers/real-cache';
import { itemStatsAvailable, loadItemStats, saveArena } from '../../../__tests__/testEngine';
import type { OffsetInput, TickInput } from '../../../model';
import { beforeTick, walkTo } from '../../../tech';
import { ATTACK_MAGE_HAND, MAGE_HAND, olmSituation } from '../binding';
import { inputOf, LAP, LAP_OPENS, lapsFrom, lapTick, mageExample, mageTile, SPLASH_LAP } from '../mageHand';
import { playInputs, type Row } from './olmRun';

/**
 * What the 3:0 lessons say, played on the engine with the game's item stats: the lap on both walls, the
 * Accurate staff's pull from Pinky, and the longer lap after a splash. It shows what the simulator does;
 * the OSRS facts it rests on are the facts spec's.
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

function play(
  inputs: readonly TickInput[],
  through: number,
  combatSeed: number,
  side: 'east' | 'west' = 'east',
): Row[] {
  const situation = olmSituation({
    gear: 'magic',
    side,
    start: mageTile('pinky', side),
    encounterSeed: 1,
    combatSeed,
    throughTick: 0,
  });
  return playInputs({ id: 'proof', situation }, inputs, through, itemStats, situation, MAGE_HAND);
}
const ticksOf = (rows: readonly Row[], which: (row: Row) => boolean) => rows.filter(which).map((row) => row.tick);
const every4 = (count: number) => Array.from({ length: count }, (_, index) => lapTick(0) + 4 * index);
const once = (example: readonly OffsetInput[]): TickInput[] =>
  example.flatMap(({ beforeOffset, input }) =>
    input.kind === 'spawned' ? [] : [beforeTick(lapTick(LAP_OPENS) + beforeOffset, input)],
  );

it("the lessons' tiles are the Solo Standard packs'", () => {
  for (const side of ['east', 'west'] as const) {
    const markers = getPresetById(`great_olm_standard_${side}`)?.markers ?? [];
    const pack = (label: string) =>
      markers.filter((marker) => marker.label === label).map((marker) => [marker.x, marker.y]);
    expect(pack('Pinky')).toEqual([mageTile('pinky', side)]);
    expect(pack('Mage Mid / Turn')).toEqual([mageTile('mageMid', side)]);
    expect(pack('Mage Back')).toEqual([mageTile('mageBack', side)]);
    expect(pack('Mage Far')).toEqual([mageTile('mageFar', side)]);
  }
});

describe.skipIf(!WITH_ITEM_STATS)("the 3:0 on the lessons' own fights", () => {
  it.each(['east', 'west'] as const)('hits every four ticks while Olm only turns, on the %s wall', (side) => {
    const rows = play(lapsFrom(4, side), lapTick(47), 17, side);
    expect(ticksOf(rows, (row) => row.hit !== null)).toEqual(every4(12));
    expect(ticksOf(rows, (row) => row.head === 'turn')).toEqual(every4(12));
    expect(rows.some((row) => row.head === 'attack' || row.special)).toBe(false);
  });

  it('the hit from Pinky pulls the player two tiles toward the mage hand on its own tick', () => {
    const row = play(lapsFrom(1), lapTick(0), 1).at(-1);
    expect(row?.hit).toBe('hit');
    expect(row?.player).toEqual([37, 40]);
  });

  it.each([
    [1, 8],
    [1, 12],
    [2, 8],
    [2, 12],
    [3, 12],
  ])('a click from Run-up on the tick after he acts hits on his next action (fight %i, tick %i)', (seed, acts) => {
    const situation = olmSituation({
      gear: 'magic',
      start: mageTile('runUp'),
      encounterSeed: seed,
      combatSeed: seed,
      throughTick: 0,
    });
    const hit = acts + 4;
    const lap = LAP.filter((step) => step.t > 0).map((step) => beforeTick(hit + step.t, inputOf(step, 'east')));
    const rows = playInputs(
      { id: 'proof', situation },
      [beforeTick(acts + 1, ATTACK_MAGE_HAND), ...lap],
      hit + 11,
      itemStats,
      situation,
      MAGE_HAND,
    );
    expect(rows.find((row) => row.tick === acts)?.head).not.toBeNull();
    expect(ticksOf(rows, (row) => row.hit !== null)).toEqual([hit, hit + 4, hit + 8]);
    expect(ticksOf(rows, (row) => row.head === 'turn' && row.tick > hit)).toEqual([hit + 4, hit + 8]);
    expect(rows.some((row) => row.tick > hit && row.head === 'attack')).toBe(false);
  });

  it.each([1, 2, 3])("a Run-up start on the attack before the hand's special costs one attack (fight %i)", (seed) => {
    const situation = olmSituation({
      gear: 'magic',
      start: mageTile('runUp'),
      encounterSeed: seed,
      combatSeed: seed,
      throughTick: 0,
    });
    const hit = 20;
    const lap = LAP.filter((step) => step.t > 0).map((step) => beforeTick(hit + step.t, inputOf(step, 'east')));
    const inputs = [beforeTick(hit - 3, ATTACK_MAGE_HAND), ...lap];
    const rows = playInputs({ id: 'proof', situation }, inputs, hit + 11, itemStats, situation, MAGE_HAND);
    expect(ticksOf(rows, (row) => row.hit !== null)).toEqual([hit, hit + 4, hit + 8]);
    expect(ticksOf(rows, (row) => row.special && row.tick <= hit)).toEqual([hit]);
    expect(ticksOf(rows, (row) => row.head === 'attack' && row.tick > hit)).toEqual([hit + 4]);
  });

  describe.each(['east', 'west'] as const)('from Side on the %s wall', (side) => {
    it.each([
      [1, 8],
      [1, 12],
      [1, 16],
      [2, 8],
      [2, 12],
      [3, 12],
      [3, 16],
    ])('Pinky when he acts and the hand on arrival hits on his next action (fight %i, tick %i)', (seed, acts) => {
      const situation = olmSituation({
        gear: 'magic',
        side,
        start: mageTile('side', side),
        encounterSeed: seed,
        combatSeed: seed,
        throughTick: 0,
      });
      const hit = acts + 4;
      const lap = LAP.map((step) => beforeTick(hit + step.t, inputOf(step, side)));
      const rows = playInputs(
        { id: 'proof', situation },
        [beforeTick(acts + 1, walkTo(mageTile('pinky', side))), ...lap],
        hit + 11,
        itemStats,
        situation,
        MAGE_HAND,
      );
      const at = (tick: number) => rows.find((row) => row.tick === tick);
      expect(at(acts)?.head).not.toBeNull();
      expect(at(hit - 2)?.player).not.toEqual(mageTile('pinky', side));
      expect(at(hit - 1)?.player).toEqual(mageTile('pinky', side));
      expect(ticksOf(rows, (row) => row.hit !== null)).toEqual([hit, hit + 4, hit + 8]);
      expect(rows.some((row) => row.tick > hit && row.head === 'attack')).toBe(false);
    });
  });

  it('Run-up has no tile on the west wall, and Side has one on both', () => {
    const onFloor = ([x, y]: readonly number[]) => isOlmMainFloorTile(x, y);
    expect([onFloor(mageTile('runUp')), onFloor(mageTile('runUp', 'west'))]).toEqual([true, false]);
    expect([onFloor(mageTile('side')), onFloor(mageTile('side', 'west'))]).toEqual([true, true]);
  });

  it('a splash turns him to the middle: Mage Far saves the lap, one hit later, and Mage Back does not', () => {
    const headAt = (rows: readonly Row[], t: number) => rows.find((row) => row.tick === lapTick(t));
    const recovered = play(once(mageExample(SPLASH_LAP, LAP_OPENS)), lapTick(15), 4);
    expect(headAt(recovered, 4)?.facing).toBe('MIDDLE');
    expect(ticksOf(recovered, (row) => row.head === 'turn')).toEqual(every4(4));
    expect(ticksOf(recovered, (row) => row.hit !== null)).toEqual([lapTick(0), lapTick(4), lapTick(12)]);
    expect(recovered.some((row) => row.head === 'attack' || row.special)).toBe(false);
    const ignored = play(once(mageExample(LAP, LAP_OPENS)), lapTick(8), 4);
    expect(headAt(ignored, 8)?.head).toBe('attack');
  });
});
