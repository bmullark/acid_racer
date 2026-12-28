import { STEP } from '../sim/constants.js';
import { HEX } from './palette.js';
import { RoadGeometry, rgb } from './fenceMesh.js';

/**
 * The edges of a hole in the road (`track.gaps`): a glowing lip before and after it, and the thin cut face of the
 * road all round. The hole itself is cut out of the road's own mesh (trackMesh.js), so you see the world through it.
 * It is separate from the fence, which may be smashed while the hole stays.
 */
const LIP = { width: 0.5, lift: 0.08 };
const ROAD_THICK = 0.6;
const CROSS_STEPS = 12;                // the edges bend with the road in this many strips

export function buildGapEdges(track, { from, to, left, right }) {
  const g = new RoadGeometry(track, from), length = to - from;
  const near = rgb(HEX.hurdle), far = rgb(HEX.obstacleEdge), cut = rgb(HEX.roadCut);
  const wide = (right - left) / CROSS_STEPS;
  for (let x = left, k = 0; k < CROSS_STEPS; k++, x += wide) {
    for (const [edge, outer, color] of [[0, -LIP.width, near], [length, length + LIP.width, far]]) {
      g.quad([[x, LIP.lift, outer], [x + wide, LIP.lift, outer], [x + wide, LIP.lift, edge], [x, LIP.lift, edge]], color);
      g.quad([[x, 0, edge], [x + wide, 0, edge], [x + wide, -ROAD_THICK, edge], [x, -ROAD_THICK, edge]], cut);
    }
  }
  for (const x of [left, right]) for (let z = 0; z < length; z += STEP) g.quad([[x, 0, z], [x, 0, z + STEP], [x, -ROAD_THICK, z + STEP], [x, -ROAD_THICK, z]], cut);
  return g.mesh();
}
