import { countsPerBin } from './events.mjs';

/**
 * Read the structure of a song out of its instrument events: where the kick
 * enters (drops), where it drops out (breakdowns), the builds into each drop,
 * and the outro. All positions are in beats, snapped to bars (4 beats).
 */
export const BAR = 4;
const MIN_BREAK_BARS = 2;           // fewer silent-kick bars than this is just a gap, not a breakdown
const BUILD_BEATS = 8;              // the riser before a drop

const percentile = (values, p) => { const s = [...values].filter((v) => v > 0).sort((a, b) => a - b); return s[Math.floor(s.length * p)] || 1; };

/** Per-bar instrument activity, each role scaled 0..1 against its own busiest bars. */
export function barActivity(events, totalBeats) {
  const roles = ['kick', 'snare', 'hat', 'perc', 'bass', 'synth', 'vocal'];
  const activity = {};
  for (const role of roles) {
    const counts = countsPerBin(events, role, BAR, totalBeats);
    const top = percentile(counts, 0.9);
    activity[role] = counts.map((c) => Math.min(1, c / top));
    activity[role].raw = counts;
  }
  return activity;
}

const ARP_PER_BAR = 5.5;           // synth notes per bar from which a stretch is an arpeggio (16ths running)
const AIRY_DRUMS = 6;              // a breakdown with fewer drum hits (hat + perc) per bar than this, and no arpeggio, is airy: held pads
const MIN_SPECIAL_BEATS = 16;      // shorter breaks are only a breath

/**
 * What kind of breakdown is this? A producer's read of the arrangement:
 *   'arp'      the synth is running a pattern: the road turns, turns, turns (a wormhole)
 *   'airy'     long held pads and nothing percussive: big floaty jumps
 *   'overtake' anything else: a quiet, open stretch to pass people and collect orbs
 */
export function classifyBreak(activity, { start, end }) {
  const a = Math.floor(start / BAR), z = Math.max(a + 1, Math.floor(end / BAR));
  const per = (role) => { let t = 0; for (let i = a; i < z; i++) t += activity[role].raw[i] || 0; return t / (z - a); };
  if (end - start < MIN_SPECIAL_BEATS) return 'overtake';
  if (per('synth') >= ARP_PER_BAR) return 'arp';
  if (per('perc') + per('hat') < AIRY_DRUMS) return 'airy';
  return 'overtake';
}

/** Runs of bars (>= minBars) where the synth plays an arpeggio inside a drop: [{ start, end }] in beats. */
export function arpRuns(activity, minBars = 3) {
  const runs = [];
  let from = -1;
  const raw = activity.synth.raw;
  for (let b = 0; b <= raw.length; b++) {
    const on = b < raw.length && raw[b] >= ARP_PER_BAR + 2.5;
    if (on && from < 0) from = b;
    if (!on && from >= 0) { if (b - from >= minBars) runs.push({ start: from * BAR, end: b * BAR }); from = -1; }
  }
  return runs;
}

const MIN_ROLE_EVENTS = 16;        // a role with fewer hits than this is not part of the arrangement's energy
const LOW = 0.4;                    // a bar below this fraction of the song's loud level is "low"

/** @returns {{ drops: number[], bassEntries: number[], breaks: {start:number,end:number}[], builds: {start:number,end:number}[], outroStart: number, introEnd: number, activity: object, energy: Float32Array }} */
export function findSections(events, totalBeats) {
  const activity = barActivity(events, totalBeats);
  const bars = activity.kick.length;
  // energy = how many instruments are playing, averaged over the ones this song uses. Looking at all of
  // them (not just the kick) matters: a sidechain "ghost kick" keeps going through breakdowns.
  const roles = ['kick', 'snare', 'hat', 'perc', 'bass', 'synth'].filter((r) => (events[r] || []).length >= MIN_ROLE_EVENTS);
  const energy = new Float32Array(bars);
  for (let b = 0; b < bars; b++) energy[b] = roles.reduce((a, r) => a + activity[r][b], 0) / (roles.length || 1);
  const loud = percentile(energy, 0.9);
  const low = Array.from(energy, (e) => e < loud * LOW);

  const firstLoud = Math.max(0, low.indexOf(false));
  const lastLoud = low.lastIndexOf(false);
  const drops = [], breaks = [];
  if (firstLoud > 0) drops.push(firstLoud * BAR);
  let silent = 0;
  for (let b = firstLoud; b <= lastLoud; b++) {
    if (low[b]) { silent++; continue; }
    if (silent >= MIN_BREAK_BARS) { breaks.push({ start: (b - silent) * BAR, end: b * BAR }); drops.push(b * BAR); }
    silent = 0;
  }
  // where the bass comes in after at least two bars without it: the road answers with a sharp corner
  const bassEntries = [];
  let bassSilent = 99;
  for (let b = 0; b < bars; b++) {
    if (activity.bass[b] >= 0.4) { if (bassSilent >= 2 && b * BAR >= 16) bassEntries.push(b * BAR); bassSilent = 0; } else bassSilent++;
  }
  for (const b of breaks) b.kind = classifyBreak(activity, b);
  const builds = drops.filter((d) => d >= BUILD_BEATS * 2).map((d) => ({ start: d - BUILD_BEATS, end: d }));
  return { drops, breaks, builds, bassEntries, activity, energy, introEnd: firstLoud * BAR, outroStart: (lastLoud + 1) * BAR };
}
