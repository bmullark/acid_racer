/**
 * Pump tracks: rolling whoops where timing, not just holding the throttle, makes you fast.
 * Each wave is two beats long (20 units); the crest is on the bar's beats, so pumping is tapping
 * along. Press hop (Space) as you cross a crest to push down into the trough: a boost that grows
 * with a streak of good pumps. Press off the crest and you scrub speed instead.
 *
 * The surface itself is built in track.js (slope from `pumpSlope`); this file is the rule.
 */
export const PUMP_WAVELENGTH = 20;        // units per wave = 2 beats at cruise
export const PUMP_DEPTH = 2.2;            // trough depth below the crest (units)
export const PUMP_CREST_WINDOW = 0.16;    // good-pump window either side of the crest, as a fraction of a wave
export const PUMP_BOOST = 0.32;           // boost of the first good pump
export const PUMP_STREAK_STEP = 0.08;     // extra boost per pump already in the streak
export const PUMP_MAX_STREAK = 5;
export const PUMP_SCRUB = 0.96;           // speed kept when you pump at the wrong moment
export const PUMP_HOP_VY = 2.4;           // the little compression hop
export const PUMP_COOLDOWN = 0.35;        // seconds between pumps
export const PUMP_STREAK_TIMEOUT = 1.6;   // a streak ends this long after leaving the whoops

/** Slope of the surface at distance u into a pump piece (the crest is at u = 0, 20, 40 ...). */
export const pumpSlope = (u) => -PUMP_DEPTH * (Math.PI / PUMP_WAVELENGTH) * Math.sin((2 * Math.PI * u) / PUMP_WAVELENGTH);

/** 1 if u is within the crest window, else 2 (both mean "pump surface"). */
export function pumpZone(u) {
  const phase = (((u % PUMP_WAVELENGTH) + PUMP_WAVELENGTH) % PUMP_WAVELENGTH) / PUMP_WAVELENGTH;
  return phase < PUMP_CREST_WINDOW || phase > 1 - PUMP_CREST_WINDOW ? 1 : 2;
}

/**
 * The player pressed hop on a pump surface (`S.pump` is 1 on a crest, 2 elsewhere).
 * Gives the little compression hop, and the boost or the scrub.
 */
export function pump(ship, S) {
  const good = S.pump === 1;
  if (good) {
    ship.pumpStreak = Math.min(PUMP_MAX_STREAK, ship.pumpStreak + 1);
    const boost = (PUMP_BOOST + PUMP_STREAK_STEP * (ship.pumpStreak - 1)) * ship.stats.pump;
    ship.boostEnv = Math.max(ship.boostEnv, Math.min(1.3, boost));
  } else {
    ship.pumpStreak = 0;
    ship.vs *= PUMP_SCRUB;
  }
  ship.pumpIdle = 0;
  ship.events.push({ type: 'pump', good, streak: ship.pumpStreak });
}
