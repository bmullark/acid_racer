import { STEP, TAU, ORB_HEIGHT } from './constants.js';
import { PIECES } from './pieces.js';

/**
 * Surf lines: a curving trail of orbs that climbs the outside bank of a corner and comes back down off it.
 * Corners that follow one another share one line, so a run of banks on the same side is ridden like a wave
 * (up, dip, up again) and an S-bend swings from one bank to the other.
 *
 * Only some runs of banks get a line: a line on every corner would be the clutter it is meant to replace.
 */
const PEAK = 9;             // how far up the bank the line climbs (the wall boost pad is at about the same height)
const SWING_PEAK = 7.5;    // ... and where the next bank is on the other side: a craft can't get from one high line to the other in time
const DIP = 4;              // where it comes down to between two banks on the same side
const LEAD = 2.5;           // where a line starts and ends, just off the centre
const MIN_RUN = 60;         // units of bank worth drawing a line on
const MAX_RUN = 200;        // a line is no longer than about this ...
const REST = 300;           // ... and this much road goes by before the next
const FIRST = 60;           // none on the starting grid
const SPACING = 10;         // units between orbs
const ORB_OFFSET = 4;       // ... starting here, so none lands on the boost pad half way round a corner
const LONG_SWEEP = 120;     // a corner this long is three waves, not one

const isBank = (def) => (def.turn && !def.loop) || def.kind === 'pipe';
const wavesIn = (def) => (def.len >= LONG_SWEEP ? 3 : 1);

/** The stretches of consecutive banked pieces that get a line: [[from, to)] in piece indices. */
function surfRuns(defs, starts) {
  const runs = [];
  let clearFrom = FIRST;
  for (let pi = 0; pi < defs.length;) {
    if (!isBank(defs[pi]) || starts[pi] < clearFrom) { pi++; continue; }
    let to = pi;
    while (to < defs.length && isBank(defs[to]) && starts[to + 1] - starts[pi] <= MAX_RUN) to++;
    if (starts[to] - starts[pi] >= MIN_RUN) { runs.push([pi, to]); clearFrom = starts[to] + REST; }
    pi = Math.max(to, pi + 1);
  }
  return runs;
}

/** The points a run's line passes through, as [s, x], peaks on the outside bank. */
function lineKnots(defs, starts, [from, to]) {
  const sides = [];
  for (let pi = from; pi < to; pi++) sides.push(defs[pi].turn ? Math.sign(defs[pi].turn) : sides[sides.length - 1] ?? 1);
  const knots = [[starts[from], sides[0] * LEAD]];
  sides.forEach((side, k) => {
    const pi = from + k, waves = wavesIn(defs[pi]);
    const swings = [sides[k - 1], sides[k + 1]].some((other) => other === -side);
    for (let w = 0; w < waves; w++) {
      const at = (f) => starts[pi] + defs[pi].len * (w + f) / waves;
      const next = w < waves - 1 ? side : sides[k + 1];
      knots.push([at(0.5), side * (swings ? SWING_PEAK : PEAK)], [at(1), next === undefined ? side * LEAD : next === side ? side * DIP : 0]);
    }
  });
  return knots;
}

/**
 * @returns {{ lane: Float32Array, orbs: object[] }} `lane` is the line's x at every track sample (NaN where there
 * is none, so the rhythm layer can stay off it), `orbs` the pickups along it.
 */
export function surfLines(pieces, starts, samples) {
  const defs = pieces.map((p) => PIECES[p.type]);
  const lane = new Float32Array(samples).fill(NaN);
  const orbs = [];
  for (const run of surfRuns(defs, starts)) {
    const knots = lineKnots(defs, starts, run);
    let k = 0, pi = run[0];
    for (let s = starts[run[0]]; s < starts[run[1]]; s += STEP) {
      while (s >= knots[k + 1][0]) k++;
      while (s >= starts[pi + 1]) pi++;
      const [s0, x0] = knots[k], [s1, x1] = knots[k + 1];
      const x = x0 + (x1 - x0) * (0.5 - 0.5 * Math.cos((TAU / 2) * (s - s0) / (s1 - s0)));
      lane[s / STEP] = x;
      if ((s - starts[run[0]]) % SPACING === ORB_OFFSET) orbs.push({ kind: 'orb', surf: true, s, x, h: ORB_HEIGHT, piece: pi, playerOnly: true });
    }
  }
  return { lane, orbs };
}
