import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getPresetById } from '../../../../data/tilePackPresets';
import type { ObjTypeLoader } from '../../../../rs/config/objtype/ObjTypeLoader';
import { REAL_CACHE_TEST_TIMEOUT_MS } from '../../../../test/helpers/real-cache';
import { engineFor, itemStatsAvailable, loadItemStats, saveArena } from '../../../__tests__/testEngine';
import { exampleTake, runAttempt, scriptedPerformer } from '../../../driver';
import type { TickInput, Tile } from '../../../model';
import { beforeTick, variationsOf, walkTo } from '../../../tech';
import { ATTACK, olmSituation } from '../binding';
import flameWall from '../flame-wall.tech';
import maulStart from '../maul-start.tech';
import { intoRhythm, tickOf, tileOf } from '../meleeHand';
import { playInputs, type Row } from './olmRun';

/**
 * What the 4:1 lessons say, played on the engine with the game's item stats: the round on both walls and
 * its one-tick mistakes, the round with a hit left out, the lap that dodges everything, and where a Flame
 * Wall fits. It shows what the simulator does; the OSRS facts it rests on are the facts spec's.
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

type Options = Partial<Parameters<typeof olmSituation>[0]>;
function play(inputs: readonly TickInput[], through: number, options: Options = {}): Row[] {
  const situation = olmSituation({
    start: tileOf('rightSide', options.side),
    encounterSeed: 1,
    combatSeed: 1,
    throughTick: 0,
    ...options,
  });
  return playInputs({ id: 'proof', situation }, inputs, through, itemStats);
}
const ticksOf = (rows: readonly Row[], which: (row: Row) => boolean) => rows.filter(which).map((row) => row.tick);
const go = (tick: number, tile: Tile) => beforeTick(tick, walkTo(tile));
const hit = (tick: number) => beforeTick(tick, ATTACK);

it("the lessons' tiles are the RuneLite 4:1 pack's, Flame Skip a row south of its marker", () => {
  const markers = getPresetById('great_olm_runelite_4_1_melee')?.markers ?? [];
  const pack = (label: string) =>
    markers.filter((marker) => marker.label?.trim() === label).map((marker) => [marker.x, marker.y]);
  for (const side of ['east', 'west'] as const) {
    expect(pack('1 Mid Skip')).toContainEqual(tileOf('midSkip', side));
    expect(pack('2 Thumb')).toContainEqual(tileOf('thumb', side));
    expect(pack('3 Right Side')).toContainEqual(tileOf('rightSide', side));
  }
  expect(pack('Flame Skip (4:1)')).toContainEqual([36, 36]);
  expect(tileOf('flameSkip')).toEqual([36, 35]);
});

describe.skipIf(!WITH_ITEM_STATS)("the 4:1 on the lessons' own fights", () => {
  const from = tickOf(4, 1);
  const rounds = 4;
  const through = tickOf(3, 1 + rounds);
  const inRounds = (rows: readonly Row[]) => rows.filter((row) => row.tick >= from);

  it.each(['east', 'west'] as const)('hits every four ticks for one attack a round on the %s wall', (side) => {
    const rows = inRounds(play(intoRhythm(through, side), through, { side }));
    const at = (t: number) => Array.from({ length: rounds }, (_, round) => tickOf(t, 1 + round));
    expect(ticksOf(rows, (row) => row.hit !== null)).toEqual(
      Array.from({ length: 4 * rounds }, (_, index) => from + 1 + 4 * index),
    );
    expect(ticksOf(rows, (row) => row.head === 'attack')).toEqual(at(4));
    expect(ticksOf(rows, (row) => row.head === 'turn')).toEqual([...at(12), ...at(16)].sort((a, b) => a - b));
    expect(rows.some((row) => row.special)).toBe(false);
  });

  it.each([
    ['Mid Skip', 10, 12],
    ['Right Side', 14, 16],
  ] as const)('a click on %s one tick late lets him attack', (_name, click, looks) => {
    const late = intoRhythm(through).map((input) =>
      input.beforeTick === tickOf(click, 1) ? { ...input, beforeTick: input.beforeTick + 1 } : input,
    );
    const rows = play(late, through);
    expect(ticksOf(rows, (row) => row.head === 'attack')).toContain(tickOf(looks, 1));
  });

  it('a first hit up to three ticks late is mended by leaving out the second, and not by keeping it', () => {
    for (const late of [1, 2, 3]) {
      const before = [...intoRhythm(tickOf(3, 1)), hit(tickOf(5 + late, 1))];
      const rest = [hit(tickOf(12, 1)), go(tickOf(14, 1), tileOf('rightSide')), hit(tickOf(16, 1))];
      const skipped = play([...before, go(tickOf(9, 1), tileOf('midSkip')), ...rest], tickOf(17, 1));
      const kept = play([...before, go(tickOf(10 + late, 1), tileOf('midSkip')), ...rest], tickOf(17, 1));
      const beat = (rows: readonly Row[], t: number) => rows.find((row) => row.tick === tickOf(t, 1));
      expect(beat(skipped, 12)?.head, `${late} late`).toBe('turn');
      expect(beat(skipped, 13)?.hit, `${late} late`).toBe('hit');
      expect(beat(skipped, 16)?.head, `${late} late`).toBe('turn');
      expect(beat(skipped, 17)?.hit, `${late} late`).toBe('hit');
      expect(beat(kept, 12)?.head, `${late} late`).toBe('attack');
    }
  });

  it('the special brings anyone into the round: Thumb, then a hit right after his next attack', () => {
    const special = tickOf(16);
    const round = [
      go(special + 1, tileOf('thumb')),
      hit(special + 5),
      go(special + 10, tileOf('midSkip')),
      hit(special + 12),
      go(special + 14, tileOf('rightSide')),
      hit(special + 16),
    ];
    for (const seed of [1, 2, 3, 4]) {
      for (const firstHit of [8, 9, 10, 11]) {
        const rows = play([hit(firstHit), ...round], special + 17, { encounterSeed: seed, combatSeed: seed });
        const after = rows.filter((row) => row.tick > special);
        const name = `fight ${seed}, first hit on ${firstHit}`;
        expect(
          ticksOf(rows, (row) => row.special),
          name,
        ).toEqual([special]);
        expect(
          ticksOf(after, (row) => row.hit !== null),
          name,
        ).toEqual([5, 9, 13, 17].map((t) => special + t));
        expect(
          ticksOf(after, (row) => row.head === 'attack'),
          name,
        ).toEqual([special + 4]);
        expect(
          ticksOf(after, (row) => row.head === 'turn'),
          name,
        ).toEqual([special + 12, special + 16]);
      }
    }
  });

  it('the 1:0 lap turns him every time: no attack, no special, a hit every eight ticks', () => {
    const start = tickOf(16);
    const laps = 5;
    const inputs = Array.from({ length: laps }, (_, lap) => start + 8 * lap).flatMap((tick) => [
      go(tick, tileOf('midSkip')),
      hit(tick + 4),
      go(tick + 6, tileOf('rightSide')),
    ]);
    const rows = play([...intoRhythm(start - 1), ...inputs], start + 8 * laps - 1).filter((row) => row.tick >= start);
    expect(ticksOf(rows, (row) => row.head === 'turn')).toEqual(
      Array.from({ length: 2 * laps }, (_, index) => start + 4 * index),
    );
    expect(rows.some((row) => row.head === 'attack' || row.special)).toBe(false);
    expect(ticksOf(rows, (row) => row.hit !== null)).toEqual(
      Array.from({ length: laps }, (_, lap) => start + 5 + 8 * lap),
    );
  });

  it("the flame lessons' attack is a Flame Wall at every spot of the round, and none on Flame Skip", () => {
    const look = tickOf(4, 3);
    const wallAt = (tile: Tile) => {
      const inputs = [...intoRhythm(tickOf(17, 2)), go(tickOf(18, 2), tile)];
      const row = play(inputs, look, { element: 'flame' }).find((each) => each.tick === look);
      expect(row?.head).toBe('attack');
      return row?.walls;
    };
    expect(wallAt(tileOf('thumb'))).toEqual([41]);
    expect(wallAt(tileOf('rightSide'))).toEqual([38]);
    expect(wallAt([36, 36])).toEqual([36]);
    expect(wallAt(tileOf('flameSkip'))).toEqual([]);
  });

  it('a doused fire lets the click from Thumb through on the very next tick, in time for Olm to look', () => {
    const [world] = variationsOf(flameWall);
    const attempt = runAttempt(engineFor(world, itemStats), world, scriptedPerformer(exampleTake(world), world));
    expect(attempt.verdict.passed).toBe(true);
  });

  it('a first maul special that hits leaves two lance hits before Mid Skip, and a zero one more special', () => {
    const hits = variationsOf(maulStart).map((world) => {
      const rows = playInputs(
        world,
        exampleTake(world).start.flatMap(({ beforeOffset, input }) =>
          input.kind === 'spawned' ? [] : [beforeTick(1 + beforeOffset, input)],
        ),
        16,
        itemStats,
      );
      return rows.flatMap((row) => (row.hit === null ? [] : [[row.tick, row.hit]]));
    });
    expect(hits).toEqual([
      [
        [2, 'special'],
        [8, 'hit'],
        [12, 'hit'],
        [16, 'hit'],
      ],
      [
        [2, 'special'],
        [8, 'special'],
        [16, 'hit'],
      ],
    ]);
  });
});
