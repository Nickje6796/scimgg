import { tech } from '../../tech';
import { olmSituation } from './binding';
import {
  ALL_SPOTS,
  LAP,
  LAP_EVIDENCE,
  LAP_OPENS,
  lapGoal,
  lapOpens,
  lapTick,
  mageArrivalTip,
  mageBackTip,
  mageExample,
  mageFarTip,
  mageGuidance,
  mageLabels,
  mageMidTip,
  magePlaces,
  mageTile,
  pinkyTip,
  SPLASH_LAP,
} from './mageHand';

/** The same lap in two fights: the hit from Pinky lands in one and splashes in the other. */
const SPLASHES = 4;
const LANDS = 1;
export const HIT_SPLASHES = 'The first hit splashes';
export const HIT_LANDS = 'The first hit lands';
/** The two laps ask for different tiles on the same tick, told apart by where Olm looks. */
const route = [...SPLASH_LAP, ...LAP.filter((step) => step.kind === 'walk' && step.t !== 1)];

const situation = (combatSeed: number) =>
  olmSituation({
    gear: 'magic',
    start: mageTile('pinky'),
    encounterSeed: 1,
    combatSeed,
    throughTick: lapTick(LAP_OPENS) - 1,
  });

export default tech({
  id: 'olm-mage-splash',
  title: 'Recover from a splash with Mage Far',
  goalVersion: 1,
  purpose: 'drill',
  topic: 'Splash',
  about: "Your first hit can splash. Read it from Olm's head and take the longer way without getting hit.",
  buildsOn: 'olm-mage-lap',
  evidence: [...LAP_EVIDENCE],
  situation: situation(SPLASHES),
  places: magePlaces(ALL_SPOTS),
  placeLabels: mageLabels(ALL_SPOTS),
  tips: [mageArrivalTip(), mageMidTip(), mageFarTip(), mageBackTip(), pinkyTip()],
  guidance: { ...mageGuidance(route, LAP_OPENS), startsOver: true },
  variations: [
    { name: HIT_SPLASHES },
    { name: HIT_LANDS, situation: situation(LANDS), example: { lap: mageExample(LAP, LAP_OPENS) } },
  ],
  sections: [
    {
      id: 'lap',
      name: 'Lap',
      start: lapOpens(),
      example: mageExample(SPLASH_LAP, LAP_OPENS),
      summary:
        'Watch his head as you hit from Mage Mid. If he looks to the middle, your first hit splashed: run to Mage Far, then to Mage Back, and hit from there.',
      goal: lapGoal('east', { mid: 'olm-mage-mid', back: 'olm-mage-back' }),
    },
  ],
});
