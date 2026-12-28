import { SMASH_BOOST, MAX_ORBS, OBSTACLE_HEIGHT, PORTAL_REACH_X, TAP_BOOST, NOTE_BOOST, HAT_BOOST, SUB_BOOST, SUB_CHARGE, MAX_BOOST } from './constants.js';
import { orbPower } from './characters.js';

/** What each kind of boost pickup is worth at full strength (characters scale it, see characters.js). */
const ORB_BOOST = { orb: 0.6, wallpad: 1, tap: TAP_BOOST, note: NOTE_BOOST, hat: HAT_BOOST, sub: SUB_BOOST };

/** Things a ship can touch on the track: obstacles (crash) and pickups (boost). */

/** Run into the first live obstacle in reach: boosting (or on a pill) you smash through it, otherwise you crash. A hop clears them. */
export function hitObstacles(ship, S, track, events) {
  if (!track.obstacles.length) return;
  const smashing = ship.warp > 0 || ship.boostEnv > SMASH_BOOST;
  if (ship.invuln > 0 && !smashing) return;
  for (const o of track.obstaclesNear(ship.s - 4, ship.s + 4)) {
    if (o.hitT > 0 || (o.playerOnly && !ship.isPlayer)) continue;
    const close = Math.abs(o.s - ship.s) < (o.depth ?? 2.6) && Math.abs(o.x - ship.x) < (o.reach ?? 3.1);
    if (close && ship.y - track.height(S, ship.x) < (o.height ?? OBSTACLE_HEIGHT)) {
      o.hitT = o.dynamic ? 1e9 : 4;                      // a rhythm obstacle is hit once and gone
      if (smashing) { events.push({ type: 'smash', obstacle: o }); return; }
      ship.crash(0.45, events, 'obstacle');
      ship.vx = (ship.x >= o.x ? 1 : -1) * 9;
      return;
    }
  }
}

/**
 * Collect pickups within reach. Orbs give a small boost, wall pads a full one,
 * pints (player only) a full boost that the race ends on the "in moderation" cue
 * plus one charge towards the weapon, pills a warp (a short invincible speed burst).
 */
export function collectPickups(ship, S, track, events) {
  for (const q of track.pickupsNear(ship.s - 3, ship.s + 3)) {
    if (ship.got.has(q.id)) continue;
    if ((q.kind === 'pint' || q.playerOnly) && !ship.collectsPints) continue;
    if (Math.abs(q.s - ship.s) > 2.6 || Math.abs(q.x - ship.x) > (q.kind === 'portal' ? PORTAL_REACH_X : 2.7)) continue;
    if (Math.abs(ship.y - (track.height(S, q.x) + q.h)) > 3) continue;
    ship.got.add(q.id);
    const base = ORB_BOOST[q.kind];
    if (base !== undefined) {
      ship.boostEnv = Math.max(ship.boostEnv, Math.min(MAX_BOOST, base * orbPower(ship.stats, q.kind)));
      if (q.kind !== 'wallpad') ship.orbs = Math.min(MAX_ORBS, ship.orbs + 1);         // every orb is a round for the orb shot
      if (q.kind === 'sub') ship.charge += SUB_CHARGE;       // songs without pints still charge the weapon, from the bass
    }
    else if (q.kind === 'pint') {
      const power = orbPower(ship.stats, 'pint');
      ship.pintHold = 1; ship.boostEnv = Math.min(MAX_BOOST, power); ship.pintCue = q.cue;
      ship.charge += power >= 1.5 ? 2 : 1;                  // a pint-lover's tank fills twice as fast
    } else if (q.kind === 'portal') ship.enterPortal(q.style);
    events.push({ type: 'pickup', kind: q.kind, pickup: q });
  }
}
