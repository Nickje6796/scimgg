import { exampleTake } from '../../driver';
import type { FailureKind, OffsetInput, Take, TakeInput, Tech } from '../../model';

/** Takes for the Olm lessons' controls, made from each lesson's own example by offset, never by its words. */

export const only = (section: string, inputs: readonly OffsetInput[]): Take => ({ [section]: inputs });

export const ownOf = (lesson: Tech, section: string): readonly OffsetInput[] => exampleTake(lesson)[section];

/** `inputs` with those at `offset` made `by` ticks later. */
export function later(inputs: readonly OffsetInput[], offset: number, by = 1): OffsetInput[] {
  return inputs
    .map((each) => (each.beforeOffset === offset ? { ...each, beforeOffset: offset + by } : each))
    .sort((a, b) => a.beforeOffset - b.beforeOffset);
}

/** `inputs` without those at `offsets`. */
export const without = (inputs: readonly OffsetInput[], ...offsets: number[]): OffsetInput[] =>
  inputs.filter((each) => !offsets.includes(each.beforeOffset));

/** `inputs` with the one at `offset` replaced. */
export const changed = (inputs: readonly OffsetInput[], offset: number, input: TakeInput): OffsetInput[] =>
  inputs.map((each) => (each.beforeOffset === offset ? { ...each, input } : each));

export const failsOn = (sectionId: string, evidence: string, kind: FailureKind = 'outcome') =>
  ({ sectionId, evidence, kind }) as const;
