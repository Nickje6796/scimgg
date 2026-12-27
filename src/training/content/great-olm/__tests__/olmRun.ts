import type { ObjTypeLoader } from '../../../../rs/config/objtype/ObjTypeLoader';
import { plainEngineFor } from '../../../__tests__/testEngine';
import { TrainingDriver } from '../../../driver';
import type { Situation, Tech, TickInput, Tile } from '../../../model';
import { attackedHand, cycleTick, handHits, handSpecial, headAction, MELEE_HAND, olmState } from '../binding';

/** One committed tick of a scripted fight, what the proofs compare. */
export interface Row {
  readonly tick: number;
  readonly cycle: number | null;
  readonly player: Tile;
  readonly facing: string;
  readonly head: 'attack' | 'turn' | null;
  readonly special: boolean;
  /** The player's attack on `hand` started on this tick. */
  readonly hit: 'hit' | 'special' | null;
  /** What landed on the hand on this tick. */
  readonly landed: readonly number[];
  readonly walls: readonly number[];
  readonly burned: boolean;
}

/** `situation` played from tick zero with `inputs` (by absolute tick, the prefix's own included) through `through`. */
export function playInputs(
  lesson: Pick<Tech, 'id' | 'situation'>,
  inputs: readonly TickInput[],
  through: number,
  itemStats: ObjTypeLoader,
  situation: Situation = lesson.situation,
  hand: Parameters<typeof attackedHand>[1] = MELEE_HAND,
): Row[] {
  const tech = { ...lesson, situation: { ...situation, prefix: [], throughTick: 0 } } as unknown as Tech;
  const driver = new TrainingDriver(plainEngineFor(tech, itemStats));
  driver.applySituation(tech);
  const rows: Row[] = [];
  for (let tick = 1; tick <= through; tick++) {
    for (const each of inputs) if (each.beforeTick === tick) driver.apply(each.input);
    const sample = driver.advance();
    if (sample === null) break;
    const state = olmState(sample);
    const attack = attackedHand(sample, hand);
    rows.push({
      tick,
      cycle: cycleTick(sample),
      player: [sample.state.playerPosition[0], sample.state.playerPosition[1]],
      facing: state?.headDirection ?? '',
      head: headAction(sample),
      special: handSpecial(sample),
      hit: attack === null ? null : attack.special ? 'special' : 'hit',
      landed: handHits(sample, hand),
      walls: (state?.flameWalls ?? []).map((wall) => wall.corridorY),
      burned: sample.state.damageHistory.some((hit) => hit.tick === tick && hit.source === 'OlmFlameWall'),
    });
  }
  return rows;
}
