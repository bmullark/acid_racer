import { Track } from '../../src/sim/track.js';
import { PIECES } from '../../src/sim/pieces.js';
import { beatToTrackS } from '../../src/sim/constants.js';

/**
 * The treats laid on a library track once its road is built: pills (portals: cherry, mitsi and ghost in turn) on the songs named here,
 * pints on all the others. They are spread evenly along the track, one to a stretch, on the best straight in it:
 * preferably just before a drop's booster. Whatever is on the track already (a hand-placed portal, the pints the
 * song itself asks for) is kept, and its stretch is left alone.
 */
const PORTAL_SONGS = new Set(['double-dropping-yokes', 'drowsie-maggie', 'oro-mo-bhadin']);
const PORTAL_EVERY = 850;        // units of track to each pill (about 55 beats of the song)
const NEXT_PILL = { cherry: 'tablet', tablet: 'ghost', ghost: 'cherry' };      // up in strength, then round again
const PINT_EVERY = 850;
const FIRST = 200;               // none in the opening bars, or right on the finish line
const LAST = 200;
const CLEAR = 200;               // units between any two of them
const LAUNCH_CLEAR = 360;        // a warp must be over before the next jump, or it flies past the landing

const LANDED = 320;              // a fast racer is still high in the air this soon after the start of a launch

const PIECE_TREATS = [...Object.keys(NEXT_PILL), 'pint'];
const isLaunch = (type) => PIECES[type].kind === 'jump';

/** How good a spot a piece is, or -1 when nothing can go there. */
function score(layout, starts, pi, wantPortal) {
  const { type, zone, items } = layout[pi];
  if (type !== 'straight' && type !== 'short') return -1;
  if (items && items !== 'none') return -1;
  if (zone === 'worm') return -1;                                        // you can't line one up from inside the tube
  const from = starts[pi] - LANDED, until = starts[pi] + (wantPortal ? LAUNCH_CLEAR : 0);
  if (layout.some((p, k) => isLaunch(p.type) && starts[k] >= from && starts[k] <= until)) return -1;
  const next = layout[pi + 1]?.type;
  return 1 + (type === 'straight' ? 1 : 0) + (next === 'booster' ? 2 : 0) + (zone === 'hype' ? 1 : 0);
}

/** @returns a copy of `layout` with the song's portals or pints on it. */
export function placeSongItems(id, layout, cues = []) {
  const portals = PORTAL_SONGS.has(id);
  const { pieceStart: starts, length } = new Track(layout);
  const out = layout.map((p) => ({ ...p }));
  const placed = cues.filter((c) => c.kind === 'drink').map((c) => beatToTrackS(c.beat));
  const styles = [];
  layout.forEach((p, pi) => { if (PIECE_TREATS.includes(p.items)) { placed.push(starts[pi]); styles.push([starts[pi], p.items]); } });

  const stretches = Math.round((length - FIRST - LAST) / (portals ? PORTAL_EVERY : PINT_EVERY));
  const size = (length - FIRST - LAST) / stretches;
  for (let k = 0; k < stretches; k++) {
    const from = FIRST + k * size, to = from + size;
    if (placed.some((s) => s >= from && s < to)) continue;
    let best = -1, bestScore = 0;
    for (let pi = 0; pi < layout.length; pi++) {
      if (starts[pi] < from || starts[pi] >= to || placed.some((s) => Math.abs(s - starts[pi]) < CLEAR)) continue;
      const value = score(out, starts, pi, portals) - Math.abs(starts[pi] - (from + to) / 2) / size;      // ties go to the middle of the stretch
      if (value > bestScore) { best = pi; bestScore = value; }
    }
    if (best < 0) continue;
    const before = styles.filter(([s]) => s < starts[best]).sort((a, b) => b[0] - a[0])[0]?.[1];
    out[best].items = portals ? NEXT_PILL[before] ?? 'cherry' : 'pint';
    placed.push(starts[best]);
    styles.push([starts[best], out[best].items]);
  }
  return out;
}
