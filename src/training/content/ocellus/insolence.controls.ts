import { controls } from '../../controls';
import type { Take, Tile } from '../../model';
import { beforeOffset, walkTo } from '../../tech';
import { southSide } from './binding';
import insolence from './insolence.tech';

/** He starts on tick 14 (offset 0): swings on offsets 2, 7 and 12, each landing three ticks later. */
const [WEST, MIDDLE, EAST] = southSide(0);
const UNDER: Tile = [WEST[0] + 1, WEST[1] + 2];
const both = (under: number, out: number, to: Tile): Take => {
  const inputs = [beforeOffset(under, walkTo(UNDER)), beforeOffset(out, walkTo(to))];
  return { 'insolence-1': inputs, 'insolence-2': inputs };
};
const first = { sectionId: 'insolence-1', kind: 'hazard' } as const;

export default controls(insolence, [
  { name: 'stands still', take: {}, failsOn: { ...first, evidence: 'Insolence', tick: 19 } },
  {
    name: 'goes under after the first swing lands',
    take: both(5, 16, WEST),
    failsOn: { ...first, evidence: 'Insolence', tick: 19 },
  },
  {
    name: 'steps out before the last swing',
    take: both(1, 11, WEST),
    failsOn: { ...first, evidence: 'Insolence', tick: 29 },
  },
  {
    name: 'steps out onto the cracks',
    take: both(1, 16, MIDDLE),
    failsOn: { ...first, evidence: 'cracked floor', tick: 31 },
  },
  {
    name: 'goes under during the first swing',
    take: {
      // Each first swing cracks the corner it was aimed at, so the way out is at the other one.
      'insolence-1': [beforeOffset(4, walkTo(UNDER)), beforeOffset(16, walkTo(EAST))],
      'insolence-2': [beforeOffset(4, walkTo(UNDER)), beforeOffset(16, walkTo(WEST))],
    },
    passes: true,
  },
]);
