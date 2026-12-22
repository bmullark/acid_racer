import { BAR } from './sections.mjs';

/**
 * The bounce is the truth about when the drums play. A set can disagree with its own
 * bounce (mixer automation, a filter on the master, an edit made after the export), and
 * the game then breaks down where the song is still pounding. These fit the set's kick
 * and bass to the mix's low end, bar by bar.
 */

const LOUD = 0.5;           // a bar whose low end is at least half the song's median has drums in it
const MIN_RUN = 2;          // one odd bar is a fill or a crash, not an arrangement change
const DRUM_ROLES = ['kick', 'bass'];

/** Which bars of the mix carry a kick and bass, from the per-bar RMS of its low end. */
export function loudBars(low) {
  const median = [...low].sort((a, b) => a - b)[low.length >> 1] ?? 0;
  return [...low].map((v) => v >= median * LOUD);
}

/** Runs of at least MIN_RUN bars where `want` holds: [[from, to)] in bars. */
function runs(flags, want) {
  const out = [];
  for (let bar = 0; bar < flags.length;) {
    if (!want(bar)) { bar++; continue; }
    const from = bar;
    while (bar < flags.length && want(bar)) bar++;
    if (bar - from >= MIN_RUN) out.push([from, bar]);
  }
  return out;
}

/**
 * Drop the kick and bass from bars where the mix has no low end, and put a kick on every
 * beat of bars where the mix is loud but the set has none. Other roles are left alone.
 * @param {Record<string, {beat:number}[]>} byRole  onsets in song beats
 * @param {boolean[]} loud  per bar, from loudBars()
 * @returns {{ byRole: Record<string, {beat:number}[]>, silenced: number[][], filled: number[][] }}
 */
export function fitDrumsToMix(byRole, loud) {
  const barsWith = (...roles) => {
    const has = loud.map(() => false);
    for (const role of roles) for (const o of byRole[role] || []) { const bar = Math.floor(o.beat / BAR); if (bar >= 0 && bar < loud.length) has[bar] = true; }
    return has;
  };
  const hasKick = barsWith('kick'), hasDrums = barsWith(...DRUM_ROLES);
  const silenced = runs(loud, (bar) => hasDrums[bar] && !loud[bar]);
  const filled = runs(loud, (bar) => !hasKick[bar] && loud[bar]);
  const inRun = (list, beat) => list.some(([from, to]) => beat >= from * BAR && beat < to * BAR);
  const out = { ...byRole };
  for (const role of DRUM_ROLES) out[role] = (byRole[role] || []).filter((o) => !inRun(silenced, o.beat));
  for (const [from, to] of filled) for (let beat = from * BAR; beat < to * BAR; beat++) out.kick.push({ beat, velocity: 1, duration: 0.25 });
  out.kick.sort((a, b) => a.beat - b.beat);
  return { byRole: out, silenced, filled };
}
