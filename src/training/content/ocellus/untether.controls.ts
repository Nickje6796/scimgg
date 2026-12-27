import { controls } from '../../controls';
import { exampleTake } from '../../driver';
import type { OffsetInput, Take } from '../../model';
import { beforeOffset, protect, walkTo } from '../../tech';
import { southSide } from './binding';
import untether from './untether.tech';

/** He starts on tick 14 (offset 0): magic from offset 10, the eruption on 29 and the slam on 30. */
const own = exampleTake(untether);
/** Both Untethers as the example plays them, each input changed by `change`, or left out where it gives null. */
const both = (change: (input: OffsetInput) => OffsetInput | null): Take =>
  Object.fromEntries(Object.entries(own).map(([id, inputs]) => [id, inputs.flatMap((input) => change(input) ?? [])]));
const [WEST] = southSide(0);
const first = { sectionId: 'untether-1', kind: 'hazard' } as const;

export default controls(untether, [
  {
    name: 'keeps Protect from Melee on',
    take: both((input) => (input.beforeOffset === 2 ? null : input)),
    failsOn: { ...first, evidence: 'magic without Protect from Magic', tick: 24 },
  },
  {
    name: 'stays on the first pool',
    take: both((input) => (input.beforeOffset === 7 ? null : input)),
    failsOn: { ...first, evidence: 'void pool', tick: 24 },
  },
  {
    name: 'stays outside for the eruption',
    take: both((input) => (input.beforeOffset === 22 ? null : input)),
    failsOn: { ...first, evidence: 'eruption', tick: 43 },
  },
  {
    name: 'steps out a tick early',
    take: both((input) => (input.beforeOffset === 29 ? beforeOffset(28, walkTo(WEST)) : input)),
    failsOn: { ...first, evidence: 'eruption', tick: 43 },
  },
  {
    name: 'steps out a tick late',
    take: both((input) => (input.beforeOffset === 29 ? beforeOffset(30, walkTo(WEST)) : input)),
    failsOn: { ...first, evidence: 'slam', tick: 44 },
  },
  {
    name: 'goes back to Protect from Melee later',
    take: both((input) => (input.beforeOffset === 32 ? beforeOffset(36, protect('melee')) : input)),
    passes: true,
  },
]);
