import { AIR_LEAN, AIR_LEAN_MAX, AIR_LEAN_EDGE } from './constants.js';
import { loopAngle } from './loop.js';
import { clamp } from '../util/math.js';

/**
 * How a craft is held: pitch, roll and heading for the renderer (and heading for the orb shot). It never feeds
 * back into the motion.
 *
 * On ordinary road the heading includes `slip`, the nose's offset from the track direction. In a loop or a corkscrew
 * pitch / roll / heading are the *road's* frame and `slip` and `tilt` are the craft's own yaw and lean inside it.
 */
export function updateAttitude(ship, dt, S, track) {
  const ease = (rate) => Math.min(1, dt * rate);
  const sliding = ship.drift.on ? ship.drift.dir : 0;
  // the nose points where the craft is going (and a little further into the turn), so it visibly turns
  const targetSlip = -(Math.atan2(ship.vx, Math.max(ship.vs, 6)) * 1.15 + ship.lean * 0.14 + sliding * 0.4);
  const steerLean = -ship.vx * 0.025 - ship.lean * 0.14 - sliding * 0.2;
  ship.slip += (targetSlip - ship.slip) * ease(9);

  if (S.loop) {
    const framePitch = S.roll ? 0 : loopAngle(S);
    if (!ship.looping) { ship.tilt = ship.roll; ship.pitchIn = ship.pitch - framePitch; }
    ship.looping = true;
    ship.pitchIn -= ship.pitchIn * ease(6);                    // the nose it flew in with settles onto the road's
    ship.tilt += (steerLean - ship.tilt) * ease(8);
    ship.pitch = framePitch + ship.pitchIn;
    ship.roll = S.roll ? Math.atan2(S.rollS, S.rollC) : 0;
    ship.heading = S.yaw;
    return;
  }
  if (ship.looping) { ship.roll = ship.tilt; ship.tilt = 0; ship.looping = false; }
  const targetPitch = ship.grounded ? Math.atan(S.slope) : Math.atan2(ship.vy, Math.max(1, ship.vs)) * 0.7;
  const targetRoll = (ship.grounded ? Math.atan(track.dhdx(S, ship.x)) : airLean(ship, S)) + steerLean;
  ship.pitch += (targetPitch - ship.pitch) * ease(8);
  ship.roll += (targetRoll - ship.roll) * ease(8);
  ship.heading = S.yaw + ship.slip;
}

/**
 * The lean of a craft following a bend in the air (radians, + = right side up): in towards the inside of the bend,
 * as if the bank carried on upwards. Steeper the faster and tighter the bend, and up against the edge of the track.
 */
export function airLean(ship, S) {
  const pull = S.curv * ship.vs * ship.vs * AIR_LEAN;
  if (Math.abs(pull) < 0.02) return 0;
  const edge = Math.max(0, ship.x * Math.sign(pull) / (ship.x < 0 ? S.halfWL : S.halfWR));
  return clamp(pull + Math.sign(pull) * edge * AIR_LEAN_EDGE, -AIR_LEAN_MAX, AIR_LEAN_MAX);
}
