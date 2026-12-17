/**
 * The racers. Each character is plain data: how their craft drives and how much
 * each kind of pickup is worth to them, so choosing one is choosing a style.
 *
 *   speed     top speed multiplier            accel     how quickly it gets there
 *   handling  steering strength               boost     how hard boosts push
 *   weapon    slow strength/duration of their weapon (and how long it sticks)
 *   drift     how fast a drift charges    pump  how much a good pump on the whoops is worth
 *   trick     reward for landing spins        startCharge  pints already in the tank
 *   orb       per-pickup-kind power: hat, tap (snare), note (melody), sub (bass), orb, wallpad, pint
 *
 * `look.design` picks the craft's shape (gfx/shipDesigns.js).
 * Pure data, no DOM: it is read by the ship, the AI and the menus.
 * Append new characters at the end; ids are saved in challenge links.
 */
export const NEUTRAL_STATS = { speed: 1, accel: 1, handling: 1, boost: 1, weapon: 1, trick: 1, drift: 1, pump: 1, startCharge: 0, orb: {} };

export const CHARACTERS = {
  paddy: {
    name: 'PADDY LOTSY', title: 'THE PINTMAN', color: 0x3a2412, accent: 0xf6ecd2,
    blurb: 'Slow to start, heavy with the stout. Pints hit him twice as hard and the bass makes him roar.',
    look: { design: 'barge', width: 1.15, length: 1.0 },
    stats: { speed: 0.96, accel: 0.95, handling: 0.9, boost: 1.05, weapon: 1.2, trick: 0.8, drift: 0.9, pump: 0.8, startCharge: 1, orb: { pint: 1.8, sub: 1.5, hat: 0.8, note: 0.9 } },
    ai: 0.975,
  },
  viper: {
    name: 'VIPER HIGGINS', title: 'THE SNAKE', color: 0x22c55e, accent: 0x0b1a0b,
    blurb: 'Quick, twitchy and slippery. Weaves through hats better than anyone; a bit light on boost.',
    look: { design: 'needle', width: 0.95, length: 1.1 },
    stats: { speed: 1.07, accel: 1.05, handling: 1.2, boost: 0.88, weapon: 0.9, trick: 1.1, drift: 1.3, pump: 1.0, startCharge: 0, orb: { hat: 1.7, tap: 1.1, sub: 0.8 } },
    ai: 1.0,
  },
  gerry: {
    name: 'GERRY HANNON', title: 'THE YELLOW SUIT', color: 0xffe600, accent: 0x8a6a00,
    blurb: 'Gets up to speed in a flash and lives for the backbeat: snare taps pay him back big.',
    look: { design: 'dart', width: 1.0, length: 1.0 },
    stats: { speed: 1.0, accel: 1.2, handling: 1.0, boost: 1.1, weapon: 1.0, trick: 1.0, drift: 1.0, pump: 1.35, startCharge: 0, orb: { tap: 1.7, wallpad: 1.2, note: 0.9 } },
    ai: 0.99,
  },
  keane: {
    name: 'JOHN B KEANE', title: 'THE BALLADEER', color: 0x8a5a2b, accent: 0xffd23a,
    blurb: 'A heavy old tweed tank: slow to turn, brutal on a boost, and melody notes ring through him.',
    look: { design: 'twin', width: 1.1, length: 1.0 },
    stats: { speed: 1.04, accel: 0.8, handling: 0.82, boost: 1.3, weapon: 1.35, trick: 0.7, drift: 0.8, pump: 0.9, startCharge: 0, orb: { note: 1.8, pint: 1.2, hat: 0.8 } },
    ai: 0.985,
  },
  pat: {
    name: 'PERFORMATIVE PAT', title: 'THE PROFESSIONAL IRISHMAN', color: 0x16a34a, accent: 0xff8a00,
    blurb: 'All fiddle-diddle and no fixed style: a little extra from every orb, and the best trick score in the field.',
    look: { design: 'saucer', width: 1.0, length: 1.0 },
    stats: { speed: 0.98, accel: 1.0, handling: 1.05, boost: 1.0, weapon: 1.0, trick: 1.8, drift: 1.1, pump: 1.1, startCharge: 0, orb: { hat: 1.15, tap: 1.15, note: 1.15, sub: 1.15, orb: 1.3 } },
    ai: 0.97,
  },
};

export const CHARACTER_IDS = Object.keys(CHARACTERS);
export const DEFAULT_CHARACTER = 'gerry';

/** Stats for a character id, filled out with neutral defaults. */
export function statsFor(id) {
  const c = CHARACTERS[id];
  return { ...NEUTRAL_STATS, ...(c ? c.stats : {}), orb: { ...(c?.stats.orb || {}) } };
}

/** How much a pickup kind is worth to a ship (1 = normal). */
export const orbPower = (stats, kind) => stats.orb[kind] ?? 1;

/** The bars shown in the character select, each 0..1 (a stat of 1 is half the bar). */
export function statBars(id) {
  const s = statsFor(id);
  const bar = (v) => Math.max(0.08, Math.min(1, (v - 0.6) / 0.9));
  return { SPEED: bar(s.speed), ACCEL: bar(s.accel), HANDLING: bar(s.handling), BOOST: bar(s.boost), WEAPON: bar(s.weapon), TRICKS: bar(s.trick), DRIFT: bar(s.drift), PUMP: bar(s.pump) };
}
