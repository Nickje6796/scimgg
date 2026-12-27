import type { NpcFormulaStats } from '../../core/actors/types';

/**
 * Ocellus in his third phase, wielding the Blade. Ids and sizes are cache 2772 (build 242); stats are the
 * Wiki infobox's version 3 (https://oldschool.runescape.wiki/w/Ocellus?oldid=15422202). Every timing's source is in
 * docs/encounters/ocellus-facts-spec.md.
 */
export const OCELLUS_NPC_ID = 16677;
export const OCELLUS_SIZE = 3;
export const OCELLUS_ACTOR_ID = 'ocellus';
/** Wiki, Hitpoints: the remainder after phase 1 for a team of one. */
export const OCELLUS_MAX_HP = 5250;
/** Wiki, Defence Reduction: 60% of 250. */
export const OCELLUS_DEFENCE_FLOOR = 150;

export const OCELLUS_SEQS = {
  idle: 14840,
  walk: 14849,
  melee: 14842,
  voidShot: 14851,
  sweep: 14846,
  spin: 14869,
  spinPulse: 14870,
  spinEnd: 14871,
  untether: 14857,
  untetherFloat: 14858,
  untetherSlam: 14861,
  insolence: 14848,
} as const;

export const OCELLUS_SPOTANIMS = {
  voidShotCast: 4294,
  voidShot: 4297,
  sweep: 4335,
  spin: 4325,
  /** The purple flash before an explosion that another follows. */
  spinCharge: 4326,
  /** The purple flash before the last explosion. */
  spinBurst: 4327,
  rubble: 4346,
  pool: 4270,
  untetherCast: 4293,
  untetherCastWith: 4298,
  untetherMark: 4321,
  untetherGlow: 4319,
  insolence: 4336,
} as const;

/** Wiki, The Fractured Archive/Strategies (oldid 15441574), phase 1: "20% demonbane resistance". */
const OCELLUS_DEMONBANE_VULNERABILITY = 0.8;
const RANGED_DEFENCE = 250;
const MAGIC_DEFENCE = 200;
/** Wiki, Defence Reduction: "magic and ranged defensive bonuses will reduce to +100 ... while he is airborne". */
const AIRBORNE_DEFENCE = 100;

export function ocellusFormulaStats(airborne = false): NpcFormulaStats {
  const ranged = airborne ? AIRBORNE_DEFENCE : RANGED_DEFENCE;
  return {
    burnImmunity: null,
    freezeResistance: 0,
    poisonResistance: 100,
    attributes: ['demon'],
    demonbaneVulnerability: OCELLUS_DEMONBANE_VULNERABILITY,
    levels: { attack: 325, strength: 250, defence: 250, ranged: 300, magic: 300 },
    offensive: { atk: 150, ranged: 0, magic: 350, str: 10, rangedStr: 0, magicStr: 10 },
    defensive: {
      stab: 150,
      slash: 100,
      crush: 30,
      rangedLight: ranged,
      rangedStandard: ranged,
      rangedHeavy: ranged,
      magic: airborne ? AIRBORNE_DEFENCE : MAGIC_DEFENCE,
    },
  };
}
