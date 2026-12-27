import type { Comparability, Goal, Guidance, OffsetInput, Sample, Situation, Tile, Tip } from '../../model';
import { beforeOffset, decision, walkTo } from '../../tech';
import { handAlive, olmSituation, olmState, standsOn } from './binding';
import {
  attackAt,
  HIT_CHECKS,
  intoRhythm,
  routeExample,
  routeGuidance,
  type Step,
  tickOf,
  tileAim,
  tileOf,
  toRightSide,
} from './meleeHand';
import { IN_ON_THE_SPECIAL, KEEP_HITTING_PROMPT, onceInRound, recoverRoundGoal } from './meleeRecover';

/**
 * The hand's Teleport Portal in the 4:1: stand on it before it closes, then back into the round from wherever it was.
 * The portal is drawn two ticks after the cast and closes on the eighth; who stands on it then keeps their place and
 * takes no damage. Offsets count from the cast. `__tests__/portalProof.test.ts` plays it on both walls.
 */

/** The hand's third special is the portal: the second full round's, for a learner who stayed on Thumb. */
const CAST = tickOf(16, 2);
const LEFT_THUMB = tickOf(10, 2);
const SHOWN = 2;
const CLOSES = 8;

export const ON_PORTAL = 'on the portal';
const TO_PORTAL_PROMPT = 'A portal: click it and stand on it.';
const BACK_PROMPT = 'The portal is gone: click Right Side.';

/** One fight, by where its portal opens. */
export interface PortalFight {
  readonly seed: number;
  readonly tile: Tile;
  /** Ticks from the cast to the next special with the learner on Right Side, when they go there at once. */
  readonly cue: number;
}

export const portalSituation = (seed: number, side: 'east' | 'west' = 'east'): Situation =>
  olmSituation({
    side,
    longFight: true,
    start: tileOf('rightSide', side),
    encounterSeed: seed,
    combatSeed: seed,
    prefix: intoRhythm(CAST - 1, side).filter((input) => input.beforeTick < LEFT_THUMB),
    throughTick: CAST - 1,
  });

export function portalName({ tile: [x, y] }: PortalFight): string {
  const [thumbX, thumbY] = tileOf('thumb');
  const parts = [
    x === thumbX ? null : `${thumbX - x} west`,
    y === thumbY ? null : `${Math.abs(y - thumbY)} ${y > thumbY ? 'north' : 'south'}`,
  ].filter((part) => part !== null);
  return `Portal ${parts.join(' and ')} of Thumb`;
}

const openPortal = (sample: Sample) => olmState(sample)?.portals[0] ?? null;

/** After the portal, counted from the special that is the cue. */
function wayBack({ tile, cue }: PortalFight): readonly Step[] {
  const [x, y] = tileOf('rightSide');
  const walks = Math.ceil(Math.max(Math.abs(tile[0] - x), Math.abs(tile[1] - y)) / 2);
  const leaves = CLOSES + 1 - cue;
  return [
    {
      ...toRightSide(leaves, leaves + walks),
      check: HIT_CHECKS.first,
      needs: undefined,
      prompt: BACK_PROMPT,
    },
    ...(leaves + walks < 0 ? [attackAt(leaves + walks, KEEP_HITTING_PROMPT)] : []),
    ...IN_ON_THE_SPECIAL,
  ];
}

export const portalExample = (fight: PortalFight): OffsetInput[] => [
  decision(TO_PORTAL_PROMPT, beforeOffset(SHOWN + 1, walkTo(fight.tile))),
  ...routeExample(wayBack(fight), -fight.cue),
];

export function portalGuidance(fights: readonly PortalFight[]): Guidance {
  const all = fights.map((fight) => routeGuidance(wayBack(fight), -fight.cue));
  return {
    startsOver: true,
    applies: (beat) => all[beat.variation?.index ?? 0].applies?.(beat),
    groundClickAim: (tell) => {
      const index = tell.variation?.index ?? 0;
      if (tell.offset !== SHOWN + 1) return all[index].groundClickAim?.(tell);
      return tileAim(tell.sample, {
        tile: fights[index].tile,
        name: 'the portal',
        by: tell.sample.tick + CLOSES - 1 - SHOWN,
        check: ON_PORTAL,
        instruction: TO_PORTAL_PROMPT,
        untipped: false,
      });
    },
  };
}

export const portalTip = (): Tip => ({
  text: 'A portal opens: click it right away and stand on it.',
  checks: [ON_PORTAL],
  decisions: [TO_PORTAL_PROMPT],
  follow: (sample) => {
    const portal = openPortal(sample);
    return portal === null || standsOn(sample, [portal.x, portal.y]) ? [] : [walkTo([portal.x, portal.y])];
  },
});

export function portalGoal(): Goal {
  const back = recoverRoundGoal({ after: CLOSES, within: 68 });
  return {
    ...back,
    expect: [
      {
        name: ON_PORTAL,
        observe: (sample, { offset }) => {
          if (offset !== CLOSES - 1) return null;
          const portal = openPortal(sample);
          return portal !== null && standsOn(sample, [portal.x, portal.y])
            ? { passed: true }
            : { passed: false, reason: 'You were not on the portal when it closed, so it teleported and hurt you.' };
        },
      },
      ...back.expect,
    ],
  };
}

/** The round's tips are for a learner back from the portal, not for one crossing its tiles on the way there. */
export const afterPortal = (tip: Tip): Tip => {
  const inRound = onceInRound(tip);
  return { ...inRound, follow: (sample) => (openPortal(sample) === null ? inRound.follow(sample) : []) };
};

/** The ghost goes on as a reference once Olm looks another way than in the example's round. */
export function portalComparability(fights: readonly PortalFight[]): Comparability {
  return {
    diverged: () => null,
    matchAt: ({ sample, position, variation }) => {
      if (!handAlive(sample)) return { kind: 'hidden', reason: 'The melee hand is down.' };
      const t = position === null ? 0 : position.offset - fights[variation?.index ?? 0].cue;
      if (t < 4 || olmState(sample)?.headDirection === (t >= 12 && t < 16 ? 'MIDDLE' : 'RIGHT')) {
        return { kind: 'aligned' };
      }
      return { kind: 'reference', reason: 'Olm is looking another way in your fight.' };
    },
  };
}
