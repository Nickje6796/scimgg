import type { BeatApplicability, BeatContext, Guidance, OffsetInput, Outcome, Sample, TakeInput } from '../../model';
import { beforeOffset, decision, tech } from '../../tech';
import {
  ARM_SPECIAL,
  ATTACK,
  attackedHand,
  DEFENDER,
  ELDER_MAUL,
  handHits,
  LANCE,
  MELEE_HAND,
  olmSituation,
  WEAR_DEFENDER,
  WEAR_LANCE,
} from './binding';
import {
  attackAt,
  HIT_CHECKS,
  hitOn,
  labelsOf,
  placesOf,
  ROUND_EVIDENCE,
  ROUND_SPOTS,
  routeExample,
  routeGuidance,
  skipMid,
  tileOf,
  toMidSkip,
} from './meleeHand';

/**
 * The fight's first ticks with the Elder maul: a special as soon as it starts, a second one if the first
 * hits a zero, then the lance and defender, and into the 4:1 at Mid Skip. Either way Olm turns to the hand
 * on tick 11 and Mid Skip comes on the same tick, so the only thing the hit decides is the second special.
 */

/** Tick 1, the section's start, on Olm's cycle: his first action, cycle tick 4, is on tick 7. */
const STARTS_ON = -2;
const FIRST_SPECIAL = 1;
/** The first special's hitsplat shows on tick 4: the choice is made on the next. */
const CHOICE = 4;
const SECOND_SWING = 8;
export const MAUL_MISSED = 'The Elder maul hit a zero';
export const MAUL_HIT = 'The Elder maul hit';
const HIT_SEED = 5;
const MISS_SEED = 4;

const ROUTE = [toMidSkip(10, 11), attackAt(12)];
const opening: OffsetInput[] = [
  decision('Turn on your special attack.', beforeOffset(FIRST_SPECIAL, ARM_SPECIAL)),
  decision('Click the melee hand.', beforeOffset(FIRST_SPECIAL, ATTACK), null),
];
const swapOn = (offset: number): OffsetInput[] => [
  decision('Switch to the lance.', beforeOffset(offset, WEAR_LANCE)),
  decision('Switch to the defender.', beforeOffset(offset, WEAR_DEFENDER), null),
];
// The maul's swing leaves two hits on Thumb before Mid Skip after a first special that hit, none after a second.
const afterAHit = [
  ...opening,
  ...swapOn(CHOICE),
  decision('Click the melee hand again.', beforeOffset(CHOICE + 1, ATTACK)),
  ...routeExample(ROUTE, STARTS_ON),
];
const afterAMiss = [
  ...opening,
  decision('A zero: turn on the special again.', beforeOffset(CHOICE, ARM_SPECIAL)),
  ...swapOn(SECOND_SWING),
  ...routeExample(ROUTE, STARTS_ON),
];

/** A special costs the maul half the bar, so two empty it. */
const specialsLeft = (sample: Sample) => Math.floor(sample.state.specialAttack.energy / 50);

const firstSpecial: Outcome = {
  name: 'opening special',
  observe: (sample, { offset }) => {
    if (attackedHand(sample)?.special === true) return { passed: true };
    return offset < FIRST_SPECIAL
      ? null
      : { passed: false, reason: 'You did not open with the Elder maul special on the first tick.' };
  },
};

/** A special that hit, or both used. The first lands two ticks after its swing, before any other weapon can hit. */
const specialsUsed: Outcome = {
  name: 'second special after a zero',
  observe: (sample, { offset }) => {
    if (offset <= CHOICE && handHits(sample).some((damage) => damage > 0)) return { passed: true };
    if (specialsLeft(sample) === 0) return { passed: true };
    return offset < SECOND_SWING
      ? null
      : { passed: false, reason: 'The first special hit a zero and you did not use the second one.' };
  },
};

const lanceOn: Outcome = {
  name: 'lance and defender',
  observe: (sample, { offset }) => {
    if (offset < 15) return null;
    const { weapon, shield } = sample.state.playerEquipment;
    return weapon === LANCE && shield === DEFENDER
      ? { passed: true }
      : { passed: false, reason: 'You were not wearing the lance and defender for the hit after Mid Skip.' };
  },
};

const wears = (sample: Sample, input: TakeInput) =>
  input.kind === 'action' &&
  input.action.type === 'equipFromInventory' &&
  sample.state.playerEquipment[input.action.slot] === input.action.itemId;

const route = routeGuidance(ROUTE, STARTS_ON);

function applies(beat: BeatContext): BeatApplicability | undefined {
  const { resolved, sample } = beat;
  if (wears(sample, resolved)) return { kind: 'satisfied', reason: 'You are already wearing that.' };
  if (resolved.kind === 'action' && resolved.action.type === 'specialAttackToggle') {
    if (sample.state.isSpecialAttackActive) return { kind: 'satisfied', reason: 'Your special attack is already on.' };
    if (sample.state.playerEquipment.weapon !== ELDER_MAUL) {
      return { kind: 'not-applicable', reason: 'You already put the Elder maul away.' };
    }
  }
  return route.applies?.(beat);
}
const guidance: Guidance = { ...route, applies };

const situation = (combatSeed: number) =>
  olmSituation({ gear: 'maul', start: tileOf('thumb'), encounterSeed: 1, combatSeed, throughTick: 0 });

export default tech({
  id: 'olm-maul-start',
  title: 'Start with the Elder maul',
  goalVersion: 1,
  purpose: 'drill',
  topic: 'Starting the 4:1',
  about: 'Open with an Elder maul special, use the second one if the first hits a zero, and start the 4:1 on the beat.',
  buildsOn: 'olm-melee-mid-skip',
  evidence: [...ROUND_EVIDENCE, 'src/core/combat/player/specialAttacks/types.ts'],
  situation: situation(HIT_SEED),
  places: placesOf(ROUND_SPOTS),
  placeLabels: labelsOf(ROUND_SPOTS),
  guidance,
  variations: [
    { name: MAUL_HIT },
    { name: MAUL_MISSED, situation: situation(MISS_SEED), example: { start: afterAMiss } },
  ],
  sections: [
    {
      id: 'start',
      name: 'Start',
      start: {
        name: 'the start of the fight',
        within: 2,
        matches: (sample) => sample.tick === 1 && sample.state.npcs.some((npc) => npc.id === MELEE_HAND),
      },
      example: afterAHit,
      summary:
        "Use the maul special right away. If it hits a zero, use it again. Switch to the lance and defender, and click Mid Skip one tick after Olm's head turns to the hand.",
      goal: {
        expect: [
          firstSpecial,
          specialsUsed,
          skipMid(12, STARTS_ON, 'olm-melee-mid-skip'),
          lanceOn,
          hitOn(13, STARTS_ON, HIT_CHECKS.mid, 'olm-melee-mid-skip'),
        ],
        avoid: [],
        checkpoints: [],
        within: 15,
        timeout: 'You did not get into the 4:1.',
      },
    },
  ],
});
