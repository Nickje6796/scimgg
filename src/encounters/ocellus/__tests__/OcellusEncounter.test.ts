import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clearResolvedArenaConfigs,
  getArenaAllowUnboundedFallback,
  getArenaConfig,
  setArenaConfig,
} from '../../../core/constants';
import type { SimulationEngine } from '../../../core/SimulationEngine';
import { createEmptyCombatSupplies } from '../../../types/encounterLoadout';
import { createEmptyInventory } from '../../../types/inventory';
import { createDefaultStats } from '../../../types/playerState';
import { type Coordinate, type MechanicsConfig, PrayerType, type SimulationState } from '../../../types/simulation';
import { createSimulationEngineForNewRun } from '../../simulationEngineFactory';
import { OCELLUS_AUDIO_EVENT } from '../audioCues';
import { OCELLUS_DAMAGE_SOURCES as SOURCES } from '../constants';
import { ocellusOrientation, ocellusSweepDirection, ocellusSweepRings } from '../geometry';

/** His first attack is on tick 8; a drill's special follows two hits, on tick 14. */
const SPECIAL = 14;
const { ProtectMelee, ProtectMagic } = PrayerType;

const arena = getArenaConfig();
const unbounded = getArenaAllowUnboundedFallback();
beforeEach(() => clearResolvedArenaConfigs());
afterEach(() => {
  clearResolvedArenaConfigs();
  setArenaConfig(arena, unbounded);
});

interface Click {
  readonly pray?: PrayerType | null;
  readonly walk?: Coordinate;
}
interface Tick {
  readonly tick: number;
  readonly state: SimulationState;
  readonly cues: readonly unknown[];
  /** Damage the player took on this tick, by source. */
  readonly hits: Readonly<Record<string, number>>;
}

function start(mechanics: Partial<MechanicsConfig>): SimulationEngine {
  return createSimulationEngineForNewRun({
    encounterConfig: { kind: 'ocellus', mechanics: { infiniteHealth: true, infinitePrayer: true, ...mechanics } },
    enableIntro: false,
    stats: createDefaultStats(),
    inventory: createEmptyInventory(),
    equipment: {},
    combatSupplies: createEmptyCombatSupplies(),
    attackStylePerCategory: {},
    combatSeed: 1,
    objTypeLoader: null,
  });
}

/** `clicks` by the tick they count on: a click made while tick t shows counts on t + 1. */
function play(mechanics: Partial<MechanicsConfig>, clicks: Readonly<Record<number, Click>>, through: number): Tick[] {
  const engine = start(mechanics);
  let target: Coordinate | null = null;
  const ticks: Tick[] = [];
  for (let tick = 1; tick <= through; tick++) {
    const click = clicks[tick];
    if (click?.pray !== undefined) engine.applyAction({ type: 'protectionPrayer', prayer: click.pray });
    if (click?.walk) target = click.walk;
    engine.advanceTick(target ?? engine.getState().playerPosition);
    const state = engine.getState();
    const hits: Record<string, number> = {};
    for (const hit of state.damageHistory) {
      if (hit.tick === tick && hit.targetId === 'player') hits[hit.source] = hit.effectiveDamage;
    }
    const cues = engine
      .getLastTickEvents()
      .flatMap((event) => (event.type === OCELLUS_AUDIO_EVENT ? [(event as { cue?: unknown }).cue] : []));
    ticks.push({ tick, state, hits, cues });
  }
  return ticks;
}
const at = (ticks: readonly Tick[], tick: number) => ticks[tick - 1];
const ticksHit = (ticks: readonly Tick[], source: string) =>
  ticks.filter((each) => each.hits[source] !== undefined).map((each) => each.tick);

describe('Ocellus, phase 3', () => {
  it('hits twice, sweeps, and after two of those uses Void Spin, Untether, Void Spin and Insolence', () => {
    const ticks = play({}, { 1: { pray: ProtectMelee } }, 170);
    const actions = ticks.flatMap(({ tick, state: { encounter } }) =>
      encounter.kind === 'ocellus' && encounter.state.lastAction?.tick === tick
        ? [encounter.state.lastAction.kind]
        : [],
    );
    const round = ['melee', 'melee', 'sweep', 'melee', 'melee', 'sweep'];
    expect(actions.slice(0, 28)).toEqual([
      ...round,
      'spin',
      ...round,
      'untether',
      ...round,
      'spin',
      ...round,
      'insolence',
    ]);
  });

  it('casts a void shot, blocked by Protect from Magic, at a player out of melee range', () => {
    // Off as he is about to hit: he follows a tile a tick, and is out of reach on tick 8.
    const far = { 6: { walk: [42, 45] as Coordinate } };
    const shot = (pray: PrayerType) => {
      const ticks = play({}, { ...far, 2: { pray } }, 10);
      return at(ticks, 10).hits[SOURCES.voidShot];
    };
    expect(shot(ProtectMelee)).toBeGreaterThan(0);
    expect(shot(ProtectMagic)).toBe(0);
  });

  it('sweeps the corner a player at the end of his side stands on, and misses the tile beside it', () => {
    const swept = ocellusSweepRings([36, 46], ocellusSweepDirection([36, 46], [36, 45]), 'northEast').flat();
    expect(swept).toContainEqual([36, 45]);
    expect(swept).not.toContainEqual([37, 45]);
    const hitWhenStepping = (tick: number) =>
      ticksHit(play({ ocellusAttacks: 'sweep' }, { [tick]: { walk: [37, 45] } }, 16), SOURCES.sweep);
    // He swings on tick 14. A step that lands then dodges; one sooner turns him with it, one later is too late.
    expect(hitWhenStepping(13)).toEqual([15]);
    expect(hitWhenStepping(14)).toEqual([]);
    expect(hitWhenStepping(15)).toEqual([15]);
  });

  it('sends the Void Spin its sounds: three as it starts and three on every flash', () => {
    const ticks = play({ ocellusAttacks: 'spin', ocellusQuadrant: '3' }, { 1: { pray: ProtectMelee } }, SPECIAL + 12);
    const sent = (name: string) => ticks.filter(({ cues }) => cues.includes(name)).map(({ tick }) => tick - SPECIAL);
    expect(sent('spinStart')).toEqual([0]);
    expect(sent('spinFlash')).toEqual([3, 6, 9]);
  });

  it('stays put through a sweep, so a tank who steps straight back and in again keeps his back where it was', () => {
    const start: Coordinate = [36, 45];
    const back: Coordinate = [36, 44];
    const tank = (inAgain: number) =>
      play({ ocellusAttacks: 'sweep' }, { 14: { walk: back }, [inAgain]: { walk: start } }, 18);
    const boss = (ticks: readonly Tick[], tick: number) => at(ticks, tick).state.npcs[0];
    for (const inTime of [15, 16]) {
      const ticks = tank(inTime);
      expect(ticksHit(ticks, SOURCES.sweep)).toEqual([]);
      expect(boss(ticks, 18).position).toEqual(boss(ticks, 13).position);
      expect(boss(ticks, 16).lockedFacing).toBe(ocellusOrientation(-1, -1));
    }
    // A tick later he has already come after the tank.
    expect(boss(tank(17), 18).position).not.toEqual(boss(tank(17), 13).position);
  });

  it.each([
    [1, [5]],
    [2, [5, 8]],
    [3, [5, 8, 11]],
  ])('Void Spin on quadrant %i explodes on ticks %j, each blocked by off on the flash and on at the sawblade', (quadrant, explosions) => {
    const clicks: Record<number, Click> = { 1: { pray: ProtectMelee } };
    for (const explosion of explosions) {
      clicks[SPECIAL + explosion - 1] = { pray: null };
      clicks[SPECIAL + explosion] = { pray: ProtectMelee };
    }
    const mechanics = { ocellusAttacks: 'spin', ocellusQuadrant: String(quadrant) };
    const ticks = play(mechanics, clicks, SPECIAL + 13);
    const landed = [1, ...explosions].map((offset) => SPECIAL + offset);
    expect(ticksHit(ticks, SOURCES.spin)).toEqual(landed);
    for (const tick of landed) expect(at(ticks, tick).hits[SOURCES.spin]).toBe(0);

    const left = play(mechanics, { 1: { pray: ProtectMelee } }, SPECIAL + 6);
    expect(at(left, SPECIAL + 4).state.activePrayer).toBeNull();
    expect(at(left, SPECIAL + 5).hits[SOURCES.spinSevered]).toBeGreaterThan(0);
  });

  it('plays the practice tones on the flash and the sawblade only when they are asked for', () => {
    const cues = (ocellusCues: boolean) =>
      play({ ocellusAttacks: 'spin', ocellusQuadrant: '2', ocellusCues }, {}, SPECIAL + 9).flatMap((each) =>
        each.cues.filter((cue) => cue === 'prayerOff' || cue === 'prayerOn').map((cue) => [each.tick - SPECIAL, cue]),
      );
    expect(cues(false)).toEqual([]);
    expect(cues(true)).toEqual([
      [3, 'prayerOff'],
      [4, 'prayerOn'],
      [6, 'prayerOff'],
      [7, 'prayerOn'],
    ]);
  });

  it('drops rubble on the tile the player stood on and leaves debris there', () => {
    const mechanics = { ocellusAttacks: 'spin' };
    const stayed = play(mechanics, {}, SPECIAL + 10);
    expect(ticksHit(stayed, SOURCES.rubble)).toEqual([SPECIAL + 8]);
    expect(ticksHit(stayed, SOURCES.debris)).toEqual([SPECIAL + 9, SPECIAL + 10]);
    const stepped = play(mechanics, { [SPECIAL + 7]: { walk: [37, 45] } }, SPECIAL + 10);
    expect(ticksHit(stepped, SOURCES.rubble)).toEqual([]);
    expect(ticksHit(stepped, SOURCES.debris)).toEqual([]);
  });

  it('Untether spares a player under him from the eruption, and one who steps out from the slam', () => {
    const run = (out: number) =>
      play(
        { ocellusAttacks: 'untether' },
        { 2: { pray: ProtectMagic }, [SPECIAL + 24]: { walk: [36, 46] }, [SPECIAL + out]: { walk: [36, 45] } },
        SPECIAL + 31,
      );
    const timed = run(29);
    expect(ticksHit(timed, SOURCES.eruption)).toEqual([]);
    expect(ticksHit(timed, SOURCES.slam)).toEqual([]);
    expect(ticksHit(run(28), SOURCES.eruption)).toEqual([SPECIAL + 29]);
    expect(ticksHit(run(30), SOURCES.slam)).toEqual([SPECIAL + 30]);
    for (const offset of [10, 14, 18, 22]) expect(at(timed, SPECIAL + offset).hits[SOURCES.untetherMagic]).toBe(0);
  });

  it('Insolence hits three times along the line to the player, and never under him', () => {
    const mechanics = { ocellusAttacks: 'insolence' };
    expect(ticksHit(play(mechanics, {}, SPECIAL + 18), SOURCES.insolence)).toEqual([19, 24, 29]);
    const under = play(mechanics, { [SPECIAL + 1]: { walk: [37, 47] } }, SPECIAL + 18);
    expect(ticksHit(under, SOURCES.insolence)).toEqual([]);
    expect(ticksHit(under, SOURCES.crack)).toEqual([]);
  });

  it('holds his health for the quadrant and never ends', () => {
    const ticks = play({ ocellusQuadrant: '2' }, {}, 20);
    expect(at(ticks, 20).state.npcs[0].hp).toBe(Math.floor(5250 * 0.75));
    expect(at(ticks, 20).state.encounter).toMatchObject({ state: { quadrant: 'northWest', destroyed: ['northEast'] } });
  });
});
