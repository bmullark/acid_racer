import { TAU } from './constants.js';

/**
 * Vertical loops. A loop piece is a full circle in the plane of travel that also
 * drifts sideways, so the exit lands beside the entry instead of on it.
 *
 * Per sample the track stores the road's *normal* as (nF, nY): its forward and
 * upward components. On flat road that is (0, 1); at the top of a loop it is
 * (0, -1) (upside down). The loop angle is recovered with `loopAngle`.
 */

/** Record the loop frame for sample `i`, the k-th of `count` samples in the piece. */
export function markLoop(track, i, k, count, def) {
  const theta = (TAU * k) / count;
  track.loop[i] = 1;
  track.nF[i] = -Math.sin(theta);
  track.nY[i] = Math.cos(theta);
  track.loopMid[i] = (TAU * (k + 0.5)) / count;      // direction of travel across the step i -> i+1
  track.loopDrift[i] = (def.drift || 0) / count;     // sideways shift per step
}

/**
 * Record the frame of a corkscrew's sample: the centre line runs round a helix of `def.radius` about a straight
 * axis while the road rolls `def.roll` (+1 right side up first, -1 left), so its normal always points at the axis.
 * The roll is kept as its sine and cosine (rollS, rollC) so it interpolates cleanly through upside down.
 */
export function markRoll(track, i, k, count, def) {
  const phi = (TAU * k) / count, next = (TAU * (k + 1)) / count, R = def.radius;
  track.loop[i] = 1;
  track.roll[i] = 1;
  track.rollS[i] = def.roll * Math.sin(phi);
  track.rollC[i] = Math.cos(phi);
  track.nF[i] = 0;
  track.nY[i] = Math.cos(phi);
  track.loopMid[i] = 0;
  track.loopDrift[i] = R * def.roll * (Math.sin(next) - Math.sin(phi));
  track.loopRise[i] = R * (Math.cos(phi) - Math.cos(next));
}

/** Loop angle (radians, -PI..PI, 0 = on the flat) from a track sample. */
export const loopAngle = (S) => Math.atan2(-S.nF, S.nY);
