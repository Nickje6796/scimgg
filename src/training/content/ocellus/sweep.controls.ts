import { controls } from '../../controls';
import type { Tile } from '../../model';
import { beforeOffset, walkTo } from '../../tech';
import { southSide } from './binding';
import sweep from './sweep.tech';

/** Offset 0 is his second hit, on tick 11; he swings on offset 3 and it hits on 4. Then every ten ticks. */
const [WEST, MIDDLE] = southSide(0);
const OUT: Tile = [WEST[0], WEST[1] - 1];
const caught = { sectionId: 'sweep', evidence: 'sweep', kind: 'hazard', tick: 15 } as const;

export default controls(sweep, [
  { name: 'stands still', take: {}, failsOn: caught },
  {
    name: 'steps a tick early, so he faces the new tile',
    take: { sweep: [beforeOffset(2, walkTo(OUT)), beforeOffset(5, walkTo(WEST))] },
    failsOn: caught,
  },
  {
    name: 'steps a tick late',
    take: { sweep: [beforeOffset(4, walkTo(OUT)), beforeOffset(5, walkTo(WEST))] },
    failsOn: caught,
  },
  {
    name: 'dodges but does not step in again',
    take: { sweep: [beforeOffset(3, walkTo(OUT))] },
    failsOn: { sectionId: 'sweep', evidence: 'back in before he turns', kind: 'outcome', tick: 16 },
  },
  {
    name: 'steps in again a tick later, so he has come after them',
    take: { sweep: [beforeOffset(3, walkTo(OUT)), beforeOffset(6, walkTo(WEST))] },
    failsOn: { sectionId: 'sweep', evidence: 'back in before he turns', kind: 'outcome', tick: 16 },
  },
  {
    name: 'steps in again one tick later than the example, still in time',
    take: { sweep: [beforeOffset(3, walkTo(OUT)), beforeOffset(5, walkTo(WEST))] },
    passes: true,
  },
  {
    name: 'dodges along his side and steps back',
    take: { sweep: [beforeOffset(3, walkTo(MIDDLE)), beforeOffset(5, walkTo(WEST))] },
    passes: true,
  },
]);
