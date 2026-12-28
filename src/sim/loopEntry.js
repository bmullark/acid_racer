import { HOVER, LOOP_SWOOP_MIN, LOOP_SWOOP_PER_HEIGHT, LOOP_SWOOP_MAX } from './constants.js';
import { PIECES } from './pieces.js';
import { updateSpin, resolveLanding } from './tricks.js';
import { clamp } from '../util/math.js';

/**
 * Moving vertically inside a loop or a corkscrew. A craft on the road is glued to it: no gravity, no hop, no way
 * to fall off. One that flies in over the start swoops: its height above the road closes smoothly to nothing,
 * starting from the height and the climb it came in with, before the road has turned past upright.
 */
export function rideLoop(ship, dt, input, S, track) {
  const road = track.height(S, ship.x) + HOVER * S.nY;
  if (ship.grounded) ship.swoop = null;
  else if (!ship.swoop) ship.swoop = startSwoop(ship, road, S, track);

  const lift = ship.swoop ? swoopHeight(ship.swoop, ship.s) : 0;
  ship.y = road + lift;
  if (lift > 0) {
    ship.airTime += dt;
    updateSpin(ship, dt, input.trick);
    return;
  }
  ship.vy = 0;
  ship.grounded = true;
  if (!ship.swoop) return;
  ship.swoop = null;
  ship.lastAir = ship.airTime;
  if (ship.airTime > 0.35) ship.events.push({ type: 'land', impact: 5, air: ship.airTime });
  resolveLanding(ship, ship.events);
  ship.airTime = 0;
}

function startSwoop(ship, road, S, track) {
  const height = Math.max(0.01, ship.y - road);
  const longest = PIECES[track.pieces[S.piece].type].len * LOOP_SWOOP_MAX;
  return { from: ship.s, height, climb: ship.vy / Math.max(ship.vs, 10), over: clamp(height * LOOP_SWOOP_PER_HEIGHT, LOOP_SWOOP_MIN, longest) };
}

/** Height above the road at `s`: a cubic from the entry height and slope to flat on the road; 0 once down. */
function swoopHeight({ from, height, climb, over }, s) {
  const u = (s - from) / over;
  if (u >= 1) return 0;
  return Math.max(0, height * (2 * u ** 3 - 3 * u ** 2 + 1) + climb * over * (u ** 3 - 2 * u ** 2 + u));
}
