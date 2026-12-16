import { PIPE_FLAT, PIPE_CURVE } from './constants.js';

/**
 * Cross-section of the road: flat in the middle, curving up into a wall on a
 * side with wall amount `amt` (0 = none, 1 = full half-pipe).
 */
export const wallHeight = (x, amt) => {
  const a = Math.abs(x);
  return a > PIPE_FLAT ? amt * PIPE_CURVE * (a - PIPE_FLAT) ** 2 : 0;
};

/** d(wallHeight)/dx. */
export const wallSlope = (x, amt) => {
  const a = Math.abs(x);
  return a > PIPE_FLAT ? amt * 2 * PIPE_CURVE * (a - PIPE_FLAT) * Math.sign(x) : 0;
};
