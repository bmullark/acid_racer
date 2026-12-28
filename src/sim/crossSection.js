import { PIPE_FLAT, PIPE_CURVE, BASE_HALF_WIDTH } from './constants.js';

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

const OPEN_WALL = 0.15;       // a wall higher than this is left open
const FENCE_INSET = 2;        // so the fence stops where the bank starts to climb

/**
 * How much of the road a fence closes: { x, reach }, its middle and half its length. It runs edge to edge on
 * flat road, but stops short of a bank, so riding up the wall is a way round it.
 */
export function fenceSpan(S) {
  const end = (halfW, wall) => (wall > OPEN_WALL ? BASE_HALF_WIDTH - FENCE_INSET : halfW);
  const left = -end(S.halfWL, S.pipeL), right = end(S.halfWR, S.pipeR);
  return { x: (left + right) / 2, reach: (right - left) / 2 };
}
