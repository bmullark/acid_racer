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

/** Loop angle (radians, -PI..PI, 0 = on the flat) from a track sample. */
export const loopAngle = (S) => Math.atan2(-S.nF, S.nY);
