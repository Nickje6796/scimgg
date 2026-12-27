import type { GreatOlmSnapshot } from '../../../core/encounters/snapshot';
import { isCoreEvent } from '../../../core/events/types';
import { EQUIPMENT_PRESETS } from '../../../data/playerPresets';
import { RUNE } from '../../../data/spellRunes';
import {
  GREAT_OLM_KIND,
  OLM_CLAW_SPECIAL_EVENT,
  OLM_FIRE_DOUSED_EVENT,
  type OlmSide,
} from '../../../encounters/greatOlm/constants';
import { OLM_ELEMENT_KEY, OLM_SIDE_KEY, OLM_START_PHASE_KEY } from '../../../encounters/greatOlm/controls';
import {
  OLM_FIRE_WALL_ACTOR_PREFIX,
  OLM_HEAD_ACTOR_ID,
  OLM_LEFT_CLAW_ACTOR_ID,
  OLM_RIGHT_CLAW_ACTOR_ID,
  OLM_SEQS,
} from '../../../npcs/olm/constants';
import { getDefaultAttackStyleIndex, getWeaponCategoryKey } from '../../../types/attackStyles';
import { cloneCombatSupplies, createEmptyCombatSupplies } from '../../../types/encounterLoadout';
import type { Inventory } from '../../../types/inventory';
import { createDefaultStats } from '../../../types/playerState';
import { PrayerType } from '../../../types/simulation';
import type { Baseline, EndsWhen, Hazard, Sample, Situation, SpawnKind, TakeInput, TickInput, Tile } from '../../model';
import { beforeTick } from '../../tech';

/**
 * The Great Olm, as training sees him: phase 1, with the mage hand already down (`Start 4:1`) for the melee
 * hand's lessons and with both hands up for the mage hand's, the Max (Sanguinesti) preset's gear for
 * each, and what the fight's own state shows of his head and hands. Facts: `docs/encounters/great-olm-facts-spec.md`; the simulator's own choices:
 * `docs/encounters/great-olm-policy.md`. The 4:1 route itself is `meleeHand.ts`, the 3:0 one
 * `mageHand.ts`.
 */

/** The melee hand: Olm's left claw. */
export const MELEE_HAND = OLM_LEFT_CLAW_ACTOR_ID;
/** The mage hand: Olm's right claw. */
export const MAGE_HAND = OLM_RIGHT_CLAW_ACTOR_ID;
export const HEAD = OLM_HEAD_ACTOR_ID;
type Hand = typeof MELEE_HAND | typeof MAGE_HAND | typeof HEAD;
const PLAYER = 'player';

export const ELDER_MAUL = 21003;
export const LANCE = 22978;
export const DEFENDER = 22322;

/** Clicking the melee hand. */
export const ATTACK: TakeInput = { kind: 'action', action: { type: 'attackTarget', targetId: MELEE_HAND } };
/** Clicking the mage hand. */
export const ATTACK_MAGE_HAND: TakeInput = {
  kind: 'action',
  action: { type: 'attackTarget', targetId: MAGE_HAND },
};
/** Clicking the head. */
export const ATTACK_HEAD: TakeInput = { kind: 'action', action: { type: 'attackTarget', targetId: HEAD } };
export const ARM_SPECIAL: TakeInput = { kind: 'action', action: { type: 'specialAttackToggle' } };

const PRESET = EQUIPMENT_PRESETS.great_olm.max_sang_tbow;
const PRESET_SUPPLIES = PRESET.supplies ?? createEmptyCombatSupplies();

function slotOf(item: number): number {
  const slot = PRESET.inventory.findIndex((entry) => entry?.id === item);
  if (slot < 0) throw new Error(`the Max (Sanguinesti) preset carries no item ${item}`);
  return slot;
}

/** The preset opens with the Elder maul worn; these are the clicks that swap it for the lance and defender. */
export const WEAR_LANCE: TakeInput = {
  kind: 'action',
  action: { type: 'equipFromInventory', inventoryIndex: slotOf(LANCE), itemId: LANCE, slot: 'weapon' },
};
export const WEAR_DEFENDER: TakeInput = {
  kind: 'action',
  action: { type: 'equipFromInventory', inventoryIndex: slotOf(DEFENDER), itemId: DEFENDER, slot: 'shield' },
};

/** The preset with the lance and defender already on, and the maul where the lance was. */
function lanceSet(): Pick<Baseline, 'equipment' | 'inventory'> {
  const inventory: Inventory = PRESET.inventory.map((slot) => (slot === null ? null : { ...slot }));
  inventory[slotOf(LANCE)] = { id: ELDER_MAUL };
  inventory[slotOf(DEFENDER)] = null;
  return { inventory, equipment: { ...PRESET.equipment, weapon: LANCE, shield: DEFENDER } };
}

const SANGUINESTI = 22323;
/** A powered staff's first style. */
const ACCURATE = 0;
/** The preset's magic switch, by the slot each piece is worn in. */
const MAGIC_SWITCH = {
  weapon: SANGUINESTI,
  amulet: 12002,
  legs: 21024,
  head: 21018,
  hands: 31106,
  body: 21021,
  cape: 21791,
} as const;
const WARD = 27251;

/** The preset with its magic switch already on, and what it took off where each piece was. */
function magicSet(): Pick<Baseline, 'equipment' | 'inventory'> {
  const { inventory, equipment } = switched(MAGIC_SWITCH);
  // The Elder maul is two-handed, so nothing came off for the ward.
  inventory[slotOf(WARD)] = null;
  return { inventory, equipment: { ...equipment, shield: WARD } };
}

const TWISTED_BOW = 20997;
const RAPID = 1;
/** The preset's ranged switch, by the slot each piece is worn in. */
const RANGED_SWITCH = {
  weapon: TWISTED_BOW,
  body: 27238,
  cape: 28955,
  amulet: 33639,
  legs: 27241,
  hands: 26235,
} as const;

function switched(pieces: Readonly<Record<string, number>>): {
  readonly inventory: Inventory;
  readonly equipment: Baseline['equipment'];
} {
  const inventory: Inventory = PRESET.inventory.map((slot) => (slot === null ? null : { ...slot }));
  for (const [slot, item] of Object.entries(pieces)) {
    const worn = PRESET.equipment[slot as keyof typeof PRESET.equipment];
    inventory[slotOf(item)] = worn === undefined ? null : { id: worn };
  }
  return { inventory, equipment: { ...PRESET.equipment, ...pieces } };
}

export function olmState(sample: Sample): GreatOlmSnapshot['state'] | null {
  const { encounter } = sample.state;
  return encounter.kind === GREAT_OLM_KIND ? encounter.state : null;
}

const HEAD_ATTACKS: ReadonlySet<number> = new Set([
  OLM_SEQS.headNormal.attackLeft,
  OLM_SEQS.headNormal.attackMiddle,
  OLM_SEQS.headNormal.attackRight,
  OLM_SEQS.headEmpowered.attackLeft,
  OLM_SEQS.headEmpowered.attackMiddle,
  OLM_SEQS.headEmpowered.attackRight,
]);
const HEAD_TURNS: ReadonlySet<number> = new Set([
  OLM_SEQS.headNormal.turnMiddleToLeft,
  OLM_SEQS.headNormal.turnLeftToMiddle,
  OLM_SEQS.headNormal.turnMiddleToRight,
  OLM_SEQS.headNormal.turnRightToMiddle,
  OLM_SEQS.headNormal.turnRightToLeft,
  OLM_SEQS.headNormal.turnLeftToRight,
  OLM_SEQS.headEmpowered.turnMiddleToLeft,
  OLM_SEQS.headEmpowered.turnLeftToMiddle,
  OLM_SEQS.headEmpowered.turnMiddleToRight,
  OLM_SEQS.headEmpowered.turnRightToMiddle,
  OLM_SEQS.headEmpowered.turnRightToLeft,
  OLM_SEQS.headEmpowered.turnLeftToRight,
]);

/** What the head started on this very sample: an attack, or a turn; null when neither. */
export function headAction(sample: Sample): 'attack' | 'turn' | null {
  const head = olmState(sample)?.head;
  if (head === undefined || head.seqStartTick !== sample.tick) return null;
  return HEAD_ATTACKS.has(head.seqId) ? 'attack' : HEAD_TURNS.has(head.seqId) ? 'turn' : null;
}

/** The head turned from the mage hand to the middle on this very sample. */
export function turnedFromMageHand(sample: Sample): boolean {
  return headAction(sample) === 'turn' && olmState(sample)?.head.seqId === OLM_SEQS.headNormal.turnLeftToMiddle;
}

/** The melee hand used its special on this sample. */
export function handSpecial(sample: Sample): boolean {
  return sample.events.some((event) => event.type === OLM_CLAW_SPECIAL_EVENT);
}

/** Ticks between Olm's actions, and in his whole cycle of four (facts spec, 4-Tick Cycle). */
export const OLM_ACTION_TICKS = 4;
export const CYCLE_TICKS = 4 * OLM_ACTION_TICKS;
/** The tick of the head's first action in a fight started with the mage hand down. */
export const FIRST_ACTION_TICK = 7;

/**
 * Where Olm's own cycle stands on `sample`, 1 to 16: he acts on 4 (first auto), 8 (nothing), 12 (second
 * auto) and 16 (hand special). Read from his next step, so it is his clock whatever the learner does.
 */
export function cycleTick(sample: Sample): number | null {
  const state = olmState(sample);
  if (state === null || sample.tick < FIRST_ACTION_TICK) return null;
  const last = (state.cycleStep + 3) % 4;
  const since = (sample.tick - FIRST_ACTION_TICK) % OLM_ACTION_TICKS;
  return ((OLM_ACTION_TICKS * (last + 1) + since - 1) % CYCLE_TICKS) + 1;
}

export function handAlive(sample: Sample, hand: Hand = MELEE_HAND): boolean {
  return sample.state.npcs.some((npc) => npc.id === hand && npc.alive);
}

/** The player's attack on `hand` (the melee hand's by default) started on this sample. A zero is still the attack. */
export function attackedHand(
  sample: Sample,
  hand: Hand = MELEE_HAND,
): { readonly special: boolean; readonly weapon: number | undefined } | null {
  for (const event of sample.events) {
    if (!isCoreEvent(event, 'attack_started') || event.sourceId !== PLAYER || event.targetId !== hand) continue;
    return { special: event.usingSpecialAttack === true, weapon: event.weaponId };
  }
  return null;
}

/** The player's hits that landed on `hand` on this sample. */
export function handHits(sample: Sample, hand: Hand = MELEE_HAND): number[] {
  return sample.events.flatMap((event) =>
    isCoreEvent(event, 'hit_applied') && event.targetId === hand ? [event.damage] : [],
  );
}

/** Attacking the hand now, the attack still on: an equip on the click's tick calls it off. */
export function attackingHand(sample: Sample, hand: Hand = MELEE_HAND): boolean {
  return sample.attacking && sample.state.attackTarget === hand;
}

export function standsOn(sample: Sample, tile: Tile): boolean {
  const [x, y] = sample.state.playerPosition;
  return x === tile[0] && y === tile[1];
}

/** The hand dying: phase 1 moves on, so no round follows. */
export const HAND_FALLS: EndsWhen = {
  signal: {
    name: "the melee hand's death",
    matches: (sample) =>
      sample.events.some((event) => isCoreEvent(event, 'actor_died') && event.actorId === MELEE_HAND),
  },
  ending: 'The melee hand is down: phase 1 is over.',
};

/** The mage hand dying: the 3:0 is over, and the melee hand is next. */
export const MAGE_HAND_FALLS: EndsWhen = {
  signal: {
    name: "the mage hand's death",
    matches: (sample) => sample.events.some((event) => isCoreEvent(event, 'actor_died') && event.actorId === MAGE_HAND),
  },
  ending: 'The mage hand is down.',
};

/** Burned by a Flame Wall: its own hits, on the wall or between the walls as they go. */
export const flameWallBurn: Hazard = {
  name: 'Flame Wall burn',
  observe: (sample) =>
    sample.state.damageHistory.some((hit) => hit.tick === sample.tick && hit.source === 'OlmFlameWall')
      ? 'The Flame Wall burned you: you were still between the walls when it ended.'
      : null,
};

/** The player doused a Fire on this sample. */
export function dousedFire(sample: Sample): boolean {
  return sample.events.some((event) => event.type === OLM_FIRE_DOUSED_EVENT);
}

/** Acid drips off the player now, leaving a pool on every tile they stand on. */
export const acidDrips = (sample: Sample): boolean => (olmState(sample)?.acidDripTicks ?? 0) > 0;

/** Olm's drip attack on this round's head attack: a drip outlasts one round, never two. */
export const acidCast = (sample: Sample): boolean => (olmState(sample)?.acidDripTicks ?? 0) > CYCLE_TICKS;

/** The ticks up to this sample, `last` of them, on which an acid pool hurt the player. */
export function acidHits(sample: Sample, last: number): number[] {
  return sample.state.damageHistory
    .filter((hit) => hit.source === 'OlmAcidPool' && hit.tick > sample.tick - last && hit.tick <= sample.tick)
    .map((hit) => hit.tick);
}

/** The rows a Flame Wall stands either side of on this sample. */
export function flameWallRows(sample: Sample): number[] {
  return (olmState(sample)?.flameWalls ?? []).map((wall) => wall.corridorY);
}

/** The Fire on `tile`, among those a Flame Wall lights on a sample. */
export function fireOn(tile: Tile): SpawnKind {
  return {
    name: 'fire',
    spawnedIn: (sample) =>
      sample.state.npcs.flatMap((npc) =>
        npc.id.startsWith(OLM_FIRE_WALL_ACTOR_PREFIX) &&
        npc.spawnTick === sample.tick &&
        npc.position[0] === tile[0] &&
        npc.position[1] === tile[1]
          ? [npc.id]
          : [],
      ),
  };
}

const TRAINING_MENU = {
  cycleTracker: true,
  summary: 'Learn the 3:0 mage hand and 4:1 melee hand methods, and what to do when they go wrong.',
  topics: {
    '3:0 mage hand': 'Hit the mage hand three times a lap while Olm only turns his head.',
    'Starting the 3:0': 'Find the rhythm on the mage hand, whatever Olm was doing.',
    Splash: 'What to do when your first hit of a lap splashes.',
    '4:1 melee hand': 'With the mage hand down, hit the melee hand four times for each attack Olm gets in.',
    'Starting the 4:1': 'Find the rhythm on the melee hand, from the start or halfway.',
    Rhythm: 'Get back on the beat, or dodge every attack.',
    'Flame Wall': 'Keep your rhythm in the flame phase.',
    Acid: 'Keep your rhythm in the acid phase, and stand in less of it.',
    'Head phase': 'Shoot his head on the run, and keep clear of the falling crystals.',
  },
} as const;

/**
 * Phase 1 on `side`, from `start`, overloaded: with the mage hand down and Piety up, or, in the `magic` gear, with
 * both hands up and Augury. The `bow` gear is the Head Phase's: no hands, the Twisted bow on Rapid and Rigour. Health, run
 * energy and prayer do not run out. Both seeds are pinned: the encounter seed draws Olm's attacks, the
 * combat seed the player's hits. `element` is the phase's; only the flame lessons need theirs, and carry
 * the Ancient spellbook with ice runes to douse a Fire.
 */
export function olmSituation(options: {
  readonly side?: OlmSide;
  readonly element?: 'acid' | 'flame';
  readonly gear?: 'lance' | 'maul' | 'magic' | 'bow';
  /** Little Strength and no Piety, so the melee hand lasts through a round that goes wrong and a second try. */
  readonly longFight?: true;
  readonly start: Tile;
  readonly encounterSeed: number;
  readonly combatSeed: number;
  readonly prefix?: readonly TickInput[];
  readonly throughTick: number;
}): Situation {
  const element = options.element ?? 'acid';
  const gear =
    options.gear === 'maul'
      ? {
          inventory: PRESET.inventory.map((slot) => (slot === null ? null : { ...slot })),
          equipment: { ...PRESET.equipment },
        }
      : options.gear === 'magic'
        ? magicSet()
        : options.gear === 'bow'
          ? switched(RANGED_SWITCH)
          : lanceSet();
  const supplies = cloneCombatSupplies(PRESET_SUPPLIES);
  const styles: Record<string, number> = Object.fromEntries(
    [ELDER_MAUL, LANCE].map((weapon) => [getWeaponCategoryKey(weapon), getDefaultAttackStyleIndex(weapon)]),
  );
  // On Accurate its range is 7, so from Pinky the click on the mage hand pulls the player two tiles in; the staff's
  // default style reaches it from Pinky, and Mage Mid is then a tick too far.
  if (options.gear === 'magic') styles[getWeaponCategoryKey(SANGUINESTI)] = ACCURATE;
  if (options.gear === 'bow') styles[getWeaponCategoryKey(TWISTED_BOW)] = RAPID;
  const offensive =
    options.gear === 'magic' ? PrayerType.Augury : options.gear === 'bow' ? PrayerType.Rigour : PrayerType.Piety;
  const prayer: TickInput = beforeTick(1, { kind: 'action', action: { type: 'offensivePrayer', prayer: offensive } });
  return {
    encounter: GREAT_OLM_KIND,
    trainingMenu: TRAINING_MENU,
    baseline: {
      mechanics: {
        [OLM_START_PHASE_KEY]: options.gear === 'bow' ? 'head' : '1',
        [OLM_SIDE_KEY]: options.side ?? 'east',
        [OLM_ELEMENT_KEY]: element,
        olmMageHandDead: options.gear !== 'magic' && options.gear !== 'bow',
        olmAttacks: true,
        olmSpecials: true,
        olmShowFov: false,
        // The fight tells the tracker his clock; the learner's own help toggle shows it.
        olmShowCycle: true,
        infiniteHealth: true,
        infiniteStamina: true,
        infinitePrayer: true,
      },
      seeds: { encounterSeed: options.encounterSeed },
      combatSeed: options.combatSeed,
      start: [options.start[0], options.start[1]],
      stats: {
        ...createDefaultStats(),
        ...(options.longFight === true ? { strength: { current: 40, max: 40 } } : {}),
      },
      ...gear,
      supplies:
        element === 'flame'
          ? {
              ...supplies,
              spellbook: 'ancient',
              selectedSpell: null,
              runePouch: {
                kind: 'divine',
                slots: [{ id: RUNE.water }, { id: RUNE.blood }, { id: RUNE.death }, { id: RUNE.soul }],
              },
            }
          : supplies,
      attackStylePerCategory: styles,
      prepot: true,
      openingCommands: [],
      // Without the game's item stats the lance has no speed or range.
      reliesOnItemStats: true,
    },
    prefix:
      options.throughTick >= 1 ? [...(options.longFight === true ? [] : [prayer]), ...(options.prefix ?? [])] : [],
    throughTick: options.throughTick,
  };
}
