import type { EncounterControls } from '../../core/encounters/types';
import { OCELLUS_PRACTICE_QUADRANTS } from './constants';

/** Mechanics key: which quadrant the run is on, '1' to '3'. One Void Spin explosion more on each. A setup choice. */
export const OCELLUS_QUADRANT_KEY = 'ocellusQuadrant';
/** Mechanics key: which of his attacks the run repeats. A setup choice. */
export const OCELLUS_ATTACKS_KEY = 'ocellusAttacks';
/** Mechanics key: the Void Spin's practice cues, a word and a tone the game does not have (policy 5). */
export const OCELLUS_CUES_KEY = 'ocellusCues';

const ATTACK_CHOICES = [
  { value: 'rotation', label: 'Full' },
  { value: 'sweep', label: 'Sweeps' },
  { value: 'spin', label: 'Void Spin' },
  { value: 'untether', label: 'Untether' },
  { value: 'insolence', label: 'Insolence' },
] as const;
export type OcellusAttackSet = (typeof ATTACK_CHOICES)[number]['value'];

const QUADRANT_LABELS = ['1st', '2nd', '3rd'];

/** Quadrants destroyed before the run's own: 0 to 2. An unknown value is the first quadrant. */
export function parseOcellusDestroyed(value: unknown): number {
  const quadrant = Number(value);
  return Number.isInteger(quadrant) && quadrant >= 1 && quadrant <= OCELLUS_PRACTICE_QUADRANTS ? quadrant - 1 : 0;
}

export function parseOcellusAttacks(value: unknown): OcellusAttackSet {
  return ATTACK_CHOICES.find((choice) => choice.value === value)?.value ?? 'rotation';
}

export function buildOcellusControls(): EncounterControls {
  return {
    defaultMechanicsConfig: {
      infiniteHealth: false,
      [OCELLUS_ATTACKS_KEY]: 'rotation',
      [OCELLUS_QUADRANT_KEY]: '1',
      [OCELLUS_CUES_KEY]: false,
    },
    mechanicsToggles: [
      {
        key: OCELLUS_ATTACKS_KEY,
        label: 'Attacks',
        setup: true,
        info: 'Practice the full rotation, or repeat one attack between his melee hits.',
        choices: ATTACK_CHOICES.map(({ value, label }) => ({ value, label })),
      },
      {
        key: OCELLUS_QUADRANT_KEY,
        label: 'Quadrant',
        setup: true,
        info: 'Void Spin has one explosion on the 1st quadrant, two on the 2nd, and three on the 3rd.',
        choices: QUADRANT_LABELS.map((label, index) => ({ value: String(index + 1), label })),
      },
      {
        key: OCELLUS_CUES_KEY,
        label: 'Void Spin cues',
        group: 'aid',
        info: 'Adds a low tone when your prayer must go off and a high tone when it must go back on. The game has neither.',
      },
    ],
    debugActions: [],
  };
}
