import type { OlmSide } from '../../../encounters/greatOlm/constants';
import type { Opportunity, Situation, Tip } from '../../model';
import { walkTo } from '../../tech';
import { ATTACK_MAGE_HAND, attackingHand, headAction, MAGE_HAND, olmSituation, standsOn } from './binding';
import {
  FROM_PINKY_PROMPT,
  hitFromPinky,
  LAP,
  type MageSpot,
  type MageStep,
  mageHandUp,
  mageTile,
  offsetOf,
  walk,
} from './mageHand';

/**
 * Into the 3:0 without counting: the cue is Olm turning or attacking, and a run takes the four ticks to his
 * next action. From Side the click on Pinky arrives after three ticks, and a click on the hand on arrival hits
 * on his next action. Side is on the floor on both walls. The hit is the lap's first, so the rest is the lap.
 */

/** Olm's action that is the cue, on the lap's clock. */
export const OLM_ACTS = -4;
export const FIRST_HIT = 'first hit';
export const TO_PINKY_PROMPT = 'Olm moves: click Pinky.';

export const AFTER_FIRST_HIT: readonly MageStep[] = LAP.filter((step) => step.t > 0);
export const SIDE_ROUTE: readonly MageStep[] = [
  walk(OLM_ACTS + 1, 'pinky', -1, 'RIGHT', TO_PINKY_PROMPT, FIRST_HIT),
  hitFromPinky(0),
  ...AFTER_FIRST_HIT,
];

/** Waiting on `from`; the learner takes over after `through`, so his first action they see differs. */
export const waitingOn = (from: MageSpot, seed: number, through: number, side: OlmSide = 'east'): Situation =>
  olmSituation({
    gear: 'magic',
    side,
    start: mageTile(from, side),
    encounterSeed: seed,
    combatSeed: seed,
    throughTick: through,
  });

/** Olm acting while the learner waits on the melee side of the room, the hand left alone. */
export const olmMoves = (side: OlmSide = 'east'): Opportunity => ({
  name: "Olm's next move",
  within: 5,
  matches: (sample) =>
    mageHandUp(sample) &&
    headAction(sample) !== null &&
    !attackingHand(sample, MAGE_HAND) &&
    offsetOf(sample, side) > 2,
});

export const sideTips = (side: OlmSide = 'east'): Tip[] => [
  {
    text: 'Wait on Side. Click Pinky as soon as Olm moves.',
    checks: [FIRST_HIT],
    decisions: [TO_PINKY_PROMPT],
    follow: (sample) =>
      mageHandUp(sample) && standsOn(sample, mageTile('side', side)) && headAction(sample) !== null
        ? [walkTo(mageTile('pinky', side))]
        : [],
  },
  {
    text: 'As soon as you reach Pinky, click the mage hand.',
    checks: [FIRST_HIT],
    decisions: [FROM_PINKY_PROMPT],
    follow: (sample) =>
      mageHandUp(sample) && !attackingHand(sample, MAGE_HAND) && standsOn(sample, mageTile('pinky', side))
        ? [ATTACK_MAGE_HAND]
        : [],
  },
];
