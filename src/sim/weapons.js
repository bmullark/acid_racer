/**
 * Weapons. Pints fill a ship's `charge`; spending `cost` of them fires the
 * track's weapon. A weapon is plain data - add an entry, or change one in the
 * builder's WORLD panel, and the race picks it up. See docs/features/weapons.md.
 *
 *   effect   'blast'  a cone behind the shooter (the pint exhaust)
 *            'drop'   a hazard left on the track that catches the first ship over it
 *            'pulse'  a ring around the shooter, front and back
 *   range    reach in track units (blast / pulse)
 *   radius   size of a dropped hazard
 *   slow     speed multiplier applied to the victims (0.45 = 45% speed)
 *   seconds  how long the slow lasts
 */
export const WEAPONS = {
  exhaust:   { name: 'PINT EXHAUST', effect: 'blast', cost: 3, range: 64, slow: 0.45, seconds: 2.6, color: [0.08, 0.06, 0.1], note: 'A cloud of black smoke out of the back. Slows everyone behind you and blinds them.' },
  slick:     { name: 'OIL SLICK',    effect: 'drop',  cost: 3, radius: 5, slow: 0.35, seconds: 2.8, color: [0.12, 0.05, 0.25], note: 'Leave a slick on the track. The first rival over it spins out.' },
  shockwave: { name: 'SHOCKWAVE',    effect: 'pulse', cost: 3, range: 36, slow: 0.55, seconds: 2.0, color: [0.3, 0.9, 1.0],    note: 'A ring of force. Slows everything near you, ahead and behind.' },
};

export const WEAPON_IDS = Object.keys(WEAPONS);
/** What a racer can fire at the others: the track's weapon, or the orb shot (the same for every track). */
export const BOLT_ID = 'bolt';
export const SHOT_IDS = [...WEAPON_IDS, BOLT_ID];
export const DEFAULT_WEAPON = { id: 'exhaust', cost: 3 };
export const COST_RANGE = [1, 6];
export const SLICK_LIFETIME = 25;       // seconds a dropped hazard stays on the track
export const SLICK_ARM_TIME = 0.8;      // the owner can't trip their own slick straight away

/** Merge a project's { id, cost } with the weapon table. */
export function resolveWeapon(spec = DEFAULT_WEAPON) {
  const base = WEAPONS[spec.id] || WEAPONS.exhaust;
  const cost = Math.min(COST_RANGE[1], Math.max(COST_RANGE[0], Math.round(spec.cost ?? base.cost)));
  return { ...base, id: WEAPONS[spec.id] ? spec.id : 'exhaust', cost };
}
