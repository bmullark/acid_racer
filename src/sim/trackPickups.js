import { beatToTrackS, TAU, ORB_HEIGHT } from './constants.js';
import { PIECES, ITEMS } from './pieces.js';

/**
 * Collectables the track is built with. A pickup is
 *   { id, kind: 'orb' | 'wallpad' | 'pint' | 'portal', s, x, h, piece, cue?, style? }
 * where `h` is its height above the road surface. Ids are assigned by Track once
 * everything is sorted along the track.
 */

const ORBS_PER_TRAIL = 5;
const TRAIL_SWING = 4.5;                                    // an orb trail is an arc out to one side and back
const PINT_HEIGHT = 2.4;
const PINT_LANES = [-3.6, 0, 3.6, 0];
const PORTAL_LANES = [-4.6, 3.4, -1.8, 4.6, 0.8, -3.6];      // portals sit off-centre, a different lane per piece

/** Orb trails, placed pints, portals and wall boost pads that belong to a piece. */
export function piecePickups(pieceIndex, piece, startS) {
  const def = PIECES[piece.type];
  const out = [];
  if (piece.items === 'orbs') {
    for (let k = 0; k < ORBS_PER_TRAIL; k++) {
      out.push({ kind: 'orb', s: startS + def.len * (0.15 + 0.7 * k / (ORBS_PER_TRAIL - 1)), x: (pieceIndex % 2 ? 1 : -1) * TRAIL_SWING * Math.sin((TAU / 2) * k / (ORBS_PER_TRAIL - 1)), h: ORB_HEIGHT, piece: pieceIndex });
    }
  }
  if (piece.items === 'pint') out.push({ kind: 'pint', s: startS + def.len * 0.5, x: PINT_LANES[pieceIndex % PINT_LANES.length], h: PINT_HEIGHT, piece: pieceIndex });
  const portal = ITEMS[piece.items]?.portal;
  if (portal) out.push({ kind: 'portal', style: portal, s: startS + def.len * 0.5, x: PORTAL_LANES[pieceIndex % PORTAL_LANES.length], h: 2.2, piece: pieceIndex });
  if (def.kind === 'pipe') {
    for (const f of [0.5]) for (const side of [-1, 1]) {
      out.push({ kind: 'wallpad', s: startS + def.len * f, x: side * 10.5, h: 1.2, piece: pieceIndex });
    }
  } else if (def.turn && !def.loop) {
    const outside = def.turn > 0 ? 1 : -1;
    for (const f of [0.5]) out.push({ kind: 'wallpad', s: startS + def.len * f, x: outside * 9.6, h: 1.2, piece: pieceIndex });
  }
  return out;
}

/** One pint per "drink" cue, placed where the song plays the sample. */
export function pintPickups(cues, trackLength, pieceIndexAt) {
  const out = [];
  let n = 0;
  for (const cue of cues) {
    if (cue.kind !== 'drink') continue;
    const s = beatToTrackS(cue.beat);
    if (s < 12 || s > trackLength - 6) continue;
    out.push({ kind: 'pint', s, x: PINT_LANES[n++ % PINT_LANES.length], h: PINT_HEIGHT, cue, piece: pieceIndexAt(s) });
  }
  return out;
}
