import type { Tip } from '../../model';
import { walkTo } from '../../tech';
import { ATTACK, attackingHand, handAlive, handSpecial, headAction, standsOn } from './binding';
import { HIT_CHECKS, tileOf } from './meleeHand';

/** Into the 4:1 on the hand's special, for the lessons that start or restart it. */

export const STOP_PROMPT = 'The special: stop hitting and click Thumb.';
export const FIRST_HIT_PROMPT = 'Olm attacks: click the melee hand.';

export const stopTip = (check: string): Tip => ({
  text: 'The special is your cue: stop hitting and click Thumb.',
  checks: [check],
  decisions: [STOP_PROMPT],
  follow: (sample) => (handSpecial(sample) ? [walkTo(tileOf('thumb'))] : []),
});
export const firstHitTip = (): Tip => ({
  text: 'Wait on Thumb. Click the melee hand as soon as Olm attacks.',
  checks: [HIT_CHECKS.first],
  decisions: [FIRST_HIT_PROMPT],
  follow: (sample) =>
    handAlive(sample) && !attackingHand(sample) && headAction(sample) === 'attack' && standsOn(sample, tileOf('thumb'))
      ? [ATTACK]
      : [],
});
