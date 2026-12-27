import type { OlmHeadDirection } from '../../../encounters/greatOlm/constants';
import { cycleTickOf } from '../../../encounters/greatOlm/cycleTracker';
import type { Comparability, Goal, Guidance, OffsetInput, Outcome, Sample, TickInput, Tile, Tip } from '../../model';
import { beforeOffset, beforeTick, decision, walkTo } from '../../tech';
import { ATTACK_HEAD, attackedHand, attackingHand, HEAD, handAlive, headAction, olmState, standsOn } from './binding';
import { floorProblem, tileAim } from './meleeHand';

/**
 * The Head Phase with the Twisted bow on Rapid: a lap of four tiles in twenty ticks, a shot from each, and one attack of
 * Olm's. The bow fires every five ticks, on 5, 10, 15 and 20, and each shot is followed at once by the run to the next
 * tile. He acts on every fourth tick: he turns to Right Side on 4, attacks on 8, and turns after the player on 12, 16 and
 * 20. A lap is five of his actions and his cycle four, so the laps meet it at another point each time, and go the same.
 * Each time he acts, a crystal is aimed at the tile the player stood on and lands on his next action, well behind them.
 * The other crystals fall at random. `__tests__/headProof.test.ts` plays it on both walls.
 */

export type HeadSpot = 'rightSide' | 'midSkip' | 'farEnd' | 'center';
export const HEAD_SPOTS: readonly HeadSpot[] = ['rightSide', 'midSkip', 'farEnd', 'center'];

/** Mid Skip and Right Side are the 4:1's tiles; the other two names are training's own. */
const NAMES: Readonly<Record<HeadSpot, string>> = {
  rightSide: 'Right Side',
  midSkip: 'Mid Skip',
  farEnd: 'Far End',
  center: 'Center',
};
const EAST: Readonly<Record<HeadSpot, Tile>> = {
  rightSide: [37, 38],
  midSkip: [37, 45],
  farEnd: [37, 50],
  center: [37, 43],
};

export function headTile(spot: HeadSpot, side: 'east' | 'west' = 'east'): Tile {
  const [x, y] = EAST[spot];
  return side === 'east' ? [x, y] : [65 - x, 88 - y];
}
export const headPlaces = (): Tile[] => HEAD_SPOTS.map((spot) => headTile(spot));
export const headLabels = (): string[] => HEAD_SPOTS.map((spot) => NAMES[spot]);

export const LAP_TICKS = 20;
/** The lap tick the section starts on: his turn to Right Side. */
export const STARTS_ON = 4;
const SHOOT_PROMPT = "Click Olm's head.";
const promptFor = (spot: HeadSpot) => `Click ${NAMES[spot]}.`;

interface Leg {
  /** The lap tick the click lands on; past 20 it runs into the next lap. */
  readonly t: number;
  /** Null for a shot. */
  readonly to: HeadSpot | null;
  /** The tick the player must be on the tile by. */
  readonly by: number;
}
const shot = (t: number): Leg => ({ t, to: null, by: t });
const walk = (t: number, to: HeadSpot, by: number): Leg => ({ t, to, by });

export const HEAD_LAP: readonly Leg[] = [
  shot(5),
  walk(6, 'midSkip', 9),
  shot(10),
  walk(11, 'farEnd', 14),
  shot(15),
  walk(16, 'center', 19),
  shot(20),
  walk(21, 'rightSide', 23),
];
const inLap = (lap: number): Leg[] =>
  HEAD_LAP.map(({ t, to, by }) => ({ t: t + LAP_TICKS * lap, to, by: by + LAP_TICKS * lap }));
/** Two laps, to the last shot. */
const LEGS: readonly Leg[] = [...inLap(0), ...inLap(1).slice(0, -1)];

const inputOf = (leg: Leg, side: 'east' | 'west') => (leg.to === null ? ATTACK_HEAD : walkTo(headTile(leg.to, side)));

/** A fight started in the Head Phase on Right Side has his first turn on tick 4, so its ticks are the first lap's own. */
export function headLaps(throughTick: number, side: 'east' | 'west' = 'east'): TickInput[] {
  const inputs: TickInput[] = [];
  for (let lap = 0; LAP_TICKS * lap <= throughTick; lap++)
    for (const leg of inLap(lap)) inputs.push(beforeTick(leg.t, inputOf(leg, side)));
  return inputs.filter((input) => input.beforeTick <= throughTick);
}

export const headExample = (): OffsetInput[] =>
  LEGS.map((leg) =>
    decision(leg.to === null ? SHOOT_PROMPT : promptFor(leg.to), beforeOffset(leg.t - STARTS_ON, inputOf(leg, 'east'))),
  );

export function headCycleTick(sample: Sample): number | null {
  const state = olmState(sample);
  return state === null ? null : cycleTickOf(state);
}

const nextLap = (name: string, lap: number) => (lap === 0 ? name : `${name}, next lap`);
const at = (t: number, lap: number) => t - STARTS_ON + LAP_TICKS * lap;

const SHOTS: Readonly<Record<HeadSpot, string>> = {
  rightSide: 'shot from Right Side',
  midSkip: 'shot from Mid Skip',
  farEnd: 'shot from Far End',
  center: 'shot from Center',
};
const AWAY = 'away from Right Side';

function shotOn(t: number, from: HeadSpot, lap: number): Outcome {
  return {
    name: nextLap(SHOTS[from], lap),
    observe: (sample, { offset }) => {
      if (offset !== at(t, lap)) return null;
      if (attackedHand(sample, HEAD) !== null) return { passed: true };
      return sample.state.playerNextAttackTick > sample.tick + 1
        ? { passed: false, reason: 'You shot at another moment, so your bow was not ready.', untipped: true }
        : { passed: false, reason: 'You did not click the head in time, so you lost a shot.' };
    },
  };
}

function skipOn(t: number, spot: HeadSpot, lap: number): Outcome {
  return {
    name: nextLap(NAMES[spot], lap),
    observe: (sample, { offset }) => {
      if (offset !== at(t, lap)) return null;
      return headAction(sample) === 'turn'
        ? { passed: true }
        : { passed: false, reason: "You were still in Olm's view, so he attacked." };
    },
  };
}

/** The ticks of crystals: those aimed at the player land as he acts, the random ones two ticks after. */
const crystalHit = (sample: Sample): boolean =>
  sample.state.damageHistory.some((hit) => hit.tick === sample.tick && hit.source === 'OlmFallingCrystal');

/** Two tiles off the one he aimed at, by the time his crystal lands. */
function clearOn(t: number, lap: number): Outcome {
  return {
    name: nextLap(AWAY, lap),
    observe: (sample, { offset }) => {
      if (offset !== at(t, lap)) return null;
      return crystalHit(sample)
        ? { passed: false, reason: 'You stayed within a tile of where you stood, and his crystal landed there.' }
        : { passed: true };
    },
  };
}

const lapOutcomes = (lap: number): Outcome[] => [
  shotOn(5, 'rightSide', lap),
  clearOn(8, lap),
  shotOn(10, 'midSkip', lap),
  skipOn(12, 'midSkip', lap),
  shotOn(15, 'farEnd', lap),
  skipOn(16, 'farEnd', lap),
  skipOn(20, 'center', lap),
  shotOn(20, 'center', lap),
];

export const headGoal = (): Goal => ({
  expect: [...lapOutcomes(0), skipOn(24, 'rightSide', 0), ...lapOutcomes(1)],
  avoid: [
    {
      name: 'random crystal',
      observe: (sample, { offset }) =>
        offset % 4 === 2 && crystalHit(sample) ? 'A crystal hit you: stay two tiles away from its shadow.' : null,
    },
  ],
  checkpoints: [],
  within: 36,
  timeout: 'The two laps did not finish.',
});

const both = (name: string) => [name, nextLap(name, 1)];

/** On a tile and just having shot from it, whichever point of his cycle it is: the run to the next one. */
function afterShot(text: string, from: HeadSpot, to: HeadSpot, checks: readonly string[]): Tip {
  return {
    text,
    checks,
    decisions: [promptFor(to)],
    follow: (sample) =>
      standsOn(sample, headTile(from)) && attackedHand(sample, HEAD) !== null ? [walkTo(headTile(to))] : [],
  };
}

export const HEAD_TIPS: readonly Tip[] = [
  {
    // No run of the lap stops on or passes over another of its tiles.
    text: 'Reach the tile, then click his head right away.',
    checks: Object.values(SHOTS).flatMap(both),
    decisions: [SHOOT_PROMPT],
    follow: (sample) =>
      handAlive(sample, HEAD) &&
      !attackingHand(sample, HEAD) &&
      HEAD_SPOTS.some((spot) => standsOn(sample, headTile(spot)))
        ? [ATTACK_HEAD]
        : [],
  },
  afterShot('Shoot once from Right Side, then run to Mid Skip at once.', 'rightSide', 'midSkip', [
    ...both(NAMES.midSkip),
    ...both(AWAY),
  ]),
  afterShot('Shoot once from Mid Skip, then run to Far End at once.', 'midSkip', 'farEnd', both(NAMES.farEnd)),
  afterShot('Shoot once from Far End, then run to Center at once.', 'farEnd', 'center', both(NAMES.center)),
  afterShot('Shoot once from Center, then run to Right Side at once.', 'center', 'rightSide', [NAMES.rightSide]),
];

export const headGuidance: Guidance = {
  applies: ({ resolved, sample }) => {
    if (!handAlive(sample, HEAD)) return { kind: 'not-applicable', reason: 'Olm is dead.' };
    if (resolved.kind === 'action' && resolved.action.type === 'attackTarget' && attackingHand(sample, HEAD)) {
      return { kind: 'satisfied', reason: "You are already attacking Olm's head." };
    }
    return undefined;
  },
  groundClickAim: ({ offset, sample }) => {
    const leg = LEGS.find(({ t, to }) => to !== null && t - STARTS_ON === offset);
    if (leg === undefined || leg.to === null) return undefined;
    const tile = headTile(leg.to);
    const problem = floorProblem(sample, false, tile);
    if (problem !== null) return { kind: 'not-applicable', reason: problem };
    return tileAim(sample, {
      tile,
      name: NAMES[leg.to],
      by: sample.tick + 1 + (leg.by - leg.t),
      check: nextLap(NAMES[leg.to], leg.t > LAP_TICKS + STARTS_ON ? 1 : 0),
      instruction: promptFor(leg.to),
      // "Shoot once, then" is not true of a learner who did not just shoot.
      untipped: attackedHand(sample, HEAD) === null,
    });
  },
};

/** Which way he looks through a clean lap. */
function facingOn(lapTick: number): OlmHeadDirection {
  if (lapTick < 12) return 'RIGHT';
  return lapTick >= 16 && lapTick < 20 ? 'LEFT' : 'MIDDLE';
}

/** The ghost goes on as a reference while Olm looks another way than in the clean lap. */
export const HEAD_COMPARABILITY: Comparability = {
  diverged: () => null,
  matchAt: ({ sample, position }) => {
    if (!handAlive(sample, HEAD)) return { kind: 'hidden', reason: 'Olm is dead.' };
    const lapTick = STARTS_ON + ((position?.offset ?? 0) % LAP_TICKS);
    return position === null || olmState(sample)?.headDirection === facingOn(lapTick)
      ? { kind: 'aligned' }
      : { kind: 'reference', reason: 'Olm is looking another way in your fight.' };
  },
};
