import { controls } from '../../controls';
import type { OffsetInput, Take } from '../../model';
import { beforeOffset, protect, walkTo } from '../../tech';
import { tankTiles } from './binding';
import voidSpinThree from './void-spin-three.tech';

/** He starts to spin on tick 14 (offset 0). The explosions are on offsets 5, 8, 11. */
const EXPLOSIONS = [5, 8, 11];
const STEP = 9;
const [, ...DODGES] = tankTiles(2);

/** Every spin played alike: prayer off `off` ticks and on `on` ticks from its moment, and the step off the rubble. */
const spins = ({ off = 0, on = 0, step = true }: { off?: number; on?: number | null; step?: boolean } = {}): Take =>
  Object.fromEntries(
    DODGES.map((dodge, index) => {
      const inputs: OffsetInput[] = EXPLOSIONS.flatMap((explosion) => [
        beforeOffset(explosion - 1 + off, protect(null)),
        ...(on === null ? [] : [beforeOffset(explosion + on, protect('melee'))]),
      ]);
      if (step) inputs.push(beforeOffset(STEP, walkTo(dodge)));
      return [`spin-${index + 1}`, inputs.sort((a, b) => a.beforeOffset - b.beforeOffset)];
    }),
  );
const severed = { sectionId: 'spin-1', evidence: 'prayer on at the check', kind: 'hazard', tick: 18 } as const;
const exploded = {
  sectionId: 'spin-1',
  evidence: 'explosion without Protect from Melee',
  kind: 'hazard',
  tick: 19,
} as const;

export default controls(voidSpinThree, [
  { name: 'leaves the prayer on', take: {}, failsOn: severed },
  { name: 'turns it off a tick late', take: spins({ off: 1, on: 1 }), failsOn: severed },
  { name: 'turns it off a tick early', take: spins({ off: -1 }), passes: true },
  { name: 'never turns it back on', take: spins({ on: null }), failsOn: exploded },
  { name: 'turns it back on a tick late', take: spins({ on: 1 }), failsOn: exploded },
  { name: 'turns it back on a tick early', take: spins({ on: -1 }), failsOn: severed },
  {
    name: 'stays under the rubble',
    take: spins({ step: false }),
    failsOn: { sectionId: 'spin-1', evidence: 'rubble', kind: 'hazard', tick: 25 },
  },
]);
