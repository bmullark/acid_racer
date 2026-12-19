import {
  V0, BOLT_SPEED, BOLT_SLOW, BOLT_SECONDS, BOLT_STALL_HITS, BOLT_STALL_KEEP, BOLT_STALL_SLOW, BOLT_STALL_SECONDS,
} from './constants.js';

/**
 * The orb shot. A bolt leaves the nose and flies in a straight line in the world: where the track bends,
 * the road turns away underneath it and it ends in the wall. It smashes the first obstacle it touches,
 * and a racer it reaches is jolted; the third hit on the same racer stalls them.
 *
 * A bolt lives in track space { s, x } like everything else; `dir` is its fixed world heading, so each step
 * it moves along that heading relative to the road's yaw where it is.
 */
const SHIP_REACH = 3.4;
const OBSTACLE_REACH = 3.1;
const WALL_MARGIN = 0.6;

/** A bolt leaving a shooter ({ s, x, vs, heading }); online the shooter is only the reported position. */
export function newBolt(shooter, track) {
  const dir = Number.isFinite(shooter.heading) ? shooter.heading : track.sample(shooter.s).yaw;
  return { s: shooter.s + 3, x: shooter.x, dir, speed: Math.max(shooter.vs || 0, V0) + BOLT_SPEED, travelled: 0, owner: shooter };
}

/** Move a bolt one step along its heading. Returns false once it has hit a wall. */
export function moveBolt(b, dt, track) {
  const step = b.speed * dt;
  const off = b.dir - track.sample(b.s).yaw;           // forward is (-sin yaw, -cos yaw), +x is (cos yaw, -sin yaw)
  b.s += step * Math.cos(off);
  b.x -= step * Math.sin(off);
  b.travelled += step;
  const S = track.sample(b.s);
  return Math.abs(b.x) < (b.x < 0 ? S.halfWL : S.halfWR) - WALL_MARGIN;
}

/** The first live obstacle in the bolt's path this step, or null. */
export function obstacleInPath(b, step, track) {
  for (const o of track.obstaclesNear(b.s - 2, b.s + step + 2)) {
    if (o.hitT > 0) continue;
    if (Math.abs(o.x - b.x) < (o.reach ?? OBSTACLE_REACH)) return o;
  }
  return null;
}

/** True when `ship` is in the bolt's path this step. */
export function shipInPath(b, step, ship) {
  if (ship === b.owner || ship.finished || ship.warp > 0) return false;
  const ahead = ship.s - b.s;
  return ahead > -2 && ahead < step + 2 && Math.abs(ship.x - b.x) < SHIP_REACH;
}

/** Gone for the rest of the race (the renderer hides anything with hitT > 0). */
export function smashObstacle(o) { o.hitT = 1e9; }

/** A bolt reaches a racer: a jolt, or on the third hit a stall. Returns true for a stall. */
export function strikeShip(ship, b) {
  ship.boltHits++;
  ship.vx += (ship.x >= b.x ? 1 : -1) * 6;
  if (ship.boltHits < BOLT_STALL_HITS) {
    ship.applySlow(BOLT_SLOW, BOLT_SECONDS, 'bolt');
    return false;
  }
  ship.boltHits = 0;
  ship.vs *= BOLT_STALL_KEEP;
  ship.applySlow(BOLT_STALL_SLOW, BOLT_STALL_SECONDS, 'stall');
  return true;
}
