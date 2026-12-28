import { STEP, FENCE_HEIGHT, FENCE_DEPTH, FENCE_GAP } from './constants.js';
import { fenceSpan } from './crossSection.js';

/**
 * A fence (the rhythm layer's hurdle) and the hole in the road behind it, added to a track that is being raced.
 * The road is drawn a sample at a time, so the fence stands on the nearest sample (at most a unit, a thirtieth of
 * a second, from its beat) and the gap runs from one sample to another. Both are the player's alone.
 */
export function raiseFence(track, at) {
  const s = Math.round(at / STEP) * STEP;
  const span = fenceSpan(track.sample(s));
  const fence = track.addObstacle({ kind: 'hurdle', s, ...span, height: FENCE_HEIGHT, depth: FENCE_DEPTH, playerOnly: true, dynamic: true });
  const gap = { from: s + FENCE_GAP.from, to: s + FENCE_GAP.to, left: span.x - span.reach, right: span.x + span.reach };
  track.gaps.push(gap);
  return { fence, gap };
}
