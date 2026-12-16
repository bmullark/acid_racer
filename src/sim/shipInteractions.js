import { OBSTACLE_HEIGHT, PORTAL_REACH_X, TAP_BOOST, NOTE_BOOST } from './constants.js';

/** Things a ship can touch on the track: obstacles (crash) and pickups (boost). */

/** Crash into the first live obstacle in reach. A hop clears them. */
export function hitObstacles(ship, S, track, events) {
  if (ship.invuln > 0 || !track.obstacles.length) return;
  for (const o of track.obstaclesNear(ship.s - 4, ship.s + 4)) {
    if (o.hitT > 0) continue;
    const close = Math.abs(o.s - ship.s) < 2.6 && Math.abs(o.x - ship.x) < 3.1;
    if (close && ship.y - track.height(S, o.x) < OBSTACLE_HEIGHT) {
      o.hitT = 4;
      ship.crash(0.45, events, 'obstacle');
      ship.vx = (ship.x >= o.x ? 1 : -1) * 9;
      return;
    }
  }
}

/**
 * Collect pickups within reach. Orbs give a small boost, wall pads a full one,
 * pints (player only) a full boost that the race ends on the "in moderation" cue
 * plus one charge towards the weapon, portals a warp (a short invincible speed burst).
 */
export function collectPickups(ship, S, track, events) {
  for (const q of track.pickupsNear(ship.s - 3, ship.s + 3)) {
    if (ship.got.has(q.id)) continue;
    if ((q.kind === 'pint' || q.playerOnly) && !ship.collectsPints) continue;
    if (Math.abs(q.s - ship.s) > 2.6 || Math.abs(q.x - ship.x) > (q.kind === 'portal' ? PORTAL_REACH_X : 2.7)) continue;
    if (Math.abs(ship.y - (track.height(S, q.x) + q.h)) > 3) continue;
    ship.got.add(q.id);
    if (q.kind === 'orb') ship.boostEnv = Math.max(ship.boostEnv, 0.6);
    else if (q.kind === 'wallpad') ship.boostEnv = 1;
    else if (q.kind === 'pint') { ship.pintHold = 1; ship.boostEnv = 1; ship.pintCue = q.cue; ship.charge++; }
    else if (q.kind === 'portal') ship.enterPortal();
    else if (q.kind === 'tap') ship.boostEnv = Math.max(ship.boostEnv, TAP_BOOST);
    else if (q.kind === 'note') ship.boostEnv = Math.max(ship.boostEnv, NOTE_BOOST);
    events.push({ type: 'pickup', kind: q.kind, pickup: q });
  }
}
