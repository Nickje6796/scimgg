import { tech } from '../../tech';
import { FIRST_HIT, OLM_ACTS, olmMoves, SIDE_ROUTE, sideTips, waitingOn } from './mageEntry';
import {
  LAP_EVIDENCE,
  LAP_SPOTS,
  lapComparability,
  lapGoal,
  mageArrivalTip,
  mageBackTip,
  mageExample,
  mageGuidance,
  mageLabels,
  mageMidTip,
  magePlaces,
  pinkyTip,
} from './mageHand';

/** The start from Side on the west wall, where Run-up has no tile. */
const SIDE = 'west';
const SPOTS = ['side', ...LAP_SPOTS] as const;

export default tech({
  id: 'olm-mage-entry-west',
  title: 'Get into the 3:0 on the west wall',
  goalVersion: 1,
  purpose: 'drill',
  topic: 'Starting the 3:0',
  about: 'Wait beside Pinky. When Olm moves, run to Pinky and click the mage hand as you arrive.',
  buildsOn: 'olm-mage-entry',
  evidence: [...LAP_EVIDENCE],
  situation: waitingOn('side', 1, 5, SIDE),
  places: magePlaces(SPOTS, SIDE),
  placeLabels: mageLabels(SPOTS),
  tips: [...sideTips(SIDE), mageArrivalTip(SIDE), mageMidTip(SIDE), mageBackTip(SIDE), pinkyTip(SIDE)],
  comparability: lapComparability(OLM_ACTS, 'RIGHT'),
  guidance: { ...mageGuidance(SIDE_ROUTE, OLM_ACTS, SIDE), startsOver: true },
  variations: [
    { name: 'He turns to you' },
    { name: 'He attacks', situation: waitingOn('side', 2, 10, SIDE) },
    { name: 'He attacks, after a longer wait', situation: waitingOn('side', 3, 9, SIDE) },
    { name: 'He attacks again', situation: waitingOn('side', 3, 13, SIDE) },
  ],
  sections: [
    {
      id: 'start',
      name: 'Start',
      start: olmMoves(SIDE),
      example: mageExample(SIDE_ROUTE, OLM_ACTS, SIDE),
      summary:
        'Stand on Side and leave the hand alone. When Olm turns or attacks, click Pinky. Click the mage hand as you arrive, and you hit on his next move.',
      goal: lapGoal(SIDE, { mid: 'olm-mage-mid', back: 'olm-mage-back' }, OLM_ACTS, FIRST_HIT),
    },
  ],
});
