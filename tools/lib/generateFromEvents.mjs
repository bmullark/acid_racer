import { Track } from '../../src/sim/track.js';
import { findSections, BAR } from './sections.mjs';

/**
 * Build a track from a song's own instrument events, so the road follows the arrangement:
 *   - the intro drifts in an echo, builds before each drop are risers (hype zone),
 *     breakdowns (kick drops out) are tunnels, the outro an echo;
 *   - each drop gets a booster (or a jump that lands on it); where the bass comes in, a sharp 90 degree corner starts;
 *   - in a drop the dominant instrument chooses the shape: bass -> long banked sweeps and
 *     wall rides, hats -> zig-zag corner pairs, percussion -> gauntlets, steeps and a loop;
 *   - the last stretch before the song winds down is a wormhole and a jump finish.
 * Pump tracks (rolling whoops, two beats a wave) turn up in calm stretches and flowing drops, where the bass
 * is long and rolling. Every piece is a whole number of beats, so pieces start on bar lines the instruments hit.
 */
export const LEN = { straight: 4, short: 2, left45: 4, right45: 4, left90: 6, right90: 6, hillup: 4, hilldown: 4, steepup: 6, steepdown: 6, jump: 8, booster: 4, wallride: 6, gauntlet: 4, sweepL: 12, sweepR: 12, loopR: 8, loopL: 8, pump: 6 };
const TURN = { left45: 45, right45: -45, left90: 90, right90: -90, sweepL: 90, sweepR: -90 };
const MAX_HEADING = 90;
const MIN_GAP = 45;
const WORM_BEATS = 40;
const JUMP_COOLDOWN = 24;
const LOOP_COOLDOWN = 56;

// Sequences are written turning left; `mirror` flips them. Each is an array of piece types.
const CALM = [['pump', 'short'], ['straight'], ['short', 'short'], ['left45', 'right45'], ['hillup', 'hilldown'], ['straight', 'straight'], ['short', 'straight', 'short']];
const BUILD = [['straight', 'straight'], ['booster', 'straight'], ['left45', 'right45']];
const FLOW = [['pump', 'short'], ['pump', 'straight'], ['sweepL'], ['wallride', 'short'], ['wallride', 'wallride'], ['booster', 'wallride', 'short']];
const ZIGZAG = [['left45', 'right45'], ['left45', 'right45', 'left45', 'right45'], ['left90', 'right90'], ['booster', 'left45', 'right45']];
const PUNCH = [['pump', 'straight'], ['gauntlet', 'straight'], ['steepup', 'steepdown'], ['hillup', 'hilldown', 'booster'], ['booster', 'straight']];

const beatsOf = (seq) => seq.reduce((a, t) => a + LEN[t], 0);
const flip = (t) => (t.includes('Left') ? t.replace('Left', 'Right') : t.includes('Right') ? t.replace('Right', 'Left') : /^left/.test(t) ? t.replace('left', 'right') : /^right/.test(t) ? t.replace('right', 'left') : t === 'sweepL' ? 'sweepR' : t === 'sweepR' ? 'sweepL' : t === 'loopR' ? 'loopL' : t === 'loopL' ? 'loopR' : t);
const mirror = (seq, left) => (left ? seq : seq.map(flip));
const headingOf = (seq) => seq.reduce((a, t) => a + (TURN[t] || 0), 0);

function seeded(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

/** Which zone is the track in at this beat? */
function zoneAt(beat, S) {
  if (S.worm && beat >= S.worm.start && beat < S.worm.end) return 'worm';
  if (S.builds.some((b) => beat >= b.start && beat < b.end)) return 'hype';
  if (S.breaks.some((b) => beat >= b.start && beat < b.end)) return 'tunnel';
  if (beat < S.introEnd / 2 || beat >= S.outroStart) return 'echo';
  return 'none';
}

/** The loudest instrument of a bar picks the flavour of the road. */
function flavour(activity, bar) {
  const score = { flow: activity.bass[bar] * 1.1, zigzag: activity.hat[bar] + activity.snare[bar] * 0.3, punch: activity.perc[bar] };
  return Object.entries(score).sort((a, b) => b[1] - a[1])[0][0];
}

function build(events, totalBeats, seed) {
  const rnd = seeded(seed);
  const S = findSections(events, totalBeats);
  const end = Math.floor(totalBeats / 2) * 2;
  const lastKickBeat = S.outroStart;
  if (lastKickBeat - WORM_BEATS - 8 > S.introEnd + 64) S.worm = { start: lastKickBeat - 8 - WORM_BEATS, end: lastKickBeat - 8 };
  const corners = S.bassEntries.filter((b) => !S.drops.includes(b) && !(S.worm && b >= S.worm.start - 8 && b < S.worm.end + 8) && b < end - 16);
  const landmarks = [...S.drops, ...corners, ...(S.worm ? [S.worm.start, S.worm.end] : [])].sort((a, b) => a - b);

  const out = [];
  let beat = 0, heading = 0, sinceJump = JUMP_COOLDOWN, sinceLoop = LOOP_COOLDOWN;
  const push = (type) => { out.push({ type, zone: zoneAt(beat + LEN[type] / 2, S) }); beat += LEN[type]; heading += TURN[type] || 0; sinceJump += LEN[type]; sinceLoop += LEN[type]; };
  const room = () => (landmarks.find((l) => l > beat) ?? end) - beat;

  while (beat < end) {
    const left = end - beat;
    const bar = Math.min(S.energy.length - 1, Math.floor(beat / BAR));
    const nextDrop = S.drops.find((d) => d >= beat);
    const inWorm = S.worm && beat >= S.worm.start && beat < S.worm.end;

    if (S.worm && beat === S.worm.end - 0 && left >= 8) { push('jump'); sinceJump = 0; continue; }       // jump finish out of the tube
    if (nextDrop !== undefined && nextDrop - beat === 4 && nextDrop > S.introEnd && sinceJump >= JUMP_COOLDOWN && left >= 12) {
      push('jump'); sinceJump = 0; continue;                                                                // lands on the drop
    }
    if (corners.includes(beat) && left >= 12 && Math.abs(heading) <= MAX_HEADING) {
      push(heading > 0 ? 'right90' : heading < 0 ? 'left90' : (rnd() < 0.5 ? 'left90' : 'right90'));      // the bass arrives: turn hard
      continue;
    }
    if (S.drops.includes(beat) && !(out.length && out[out.length - 1].type === 'jump')) { push('booster'); continue; }   // the drop's own boost

    const inBreak = S.breaks.some((b) => beat >= b.start && beat < b.end);
    const inBuild = S.builds.some((b) => beat >= b.start && beat < b.end);
    const quiet = beat < S.introEnd || beat >= S.outroStart || inBreak;
    const pool = inWorm ? [['straight', 'straight'], ['left45', 'right45'], ['straight']] : quiet ? CALM : inBuild ? BUILD : { flow: FLOW, zigzag: ZIGZAG, punch: PUNCH }[flavour(S.activity, bar)];
    const wantLeft = heading > MAX_HEADING / 2 ? false : heading < -MAX_HEADING / 2 ? true : rnd() < 0.5;

    let seq = null;
    const loopOk = !quiet && !inWorm && !inBuild && sinceLoop >= LOOP_COOLDOWN && room() >= 8 && flavour(S.activity, bar) === 'punch' && rnd() < 0.5;
    if (loopOk) seq = [wantLeft ? 'loopL' : 'loopR'];
    for (let tries = 0; !seq && tries < 12; tries++) {
      const cand = mirror(pick(pool, rnd), wantLeft);
      if (beatsOf(cand) <= room() && beatsOf(cand) <= left && Math.abs(heading + headingOf(cand)) <= MAX_HEADING + 45) seq = cand;
    }
    if (!seq) seq = room() >= 4 ? ['straight'] : ['short'];
    if (seq[0].startsWith('loop')) sinceLoop = 0;
    for (const t of seq) { if (beat + LEN[t] > end) break; push(t); }
    if (beat < end && end - beat < 2) break;
  }
  return out;
}

/** The smallest gap between two parts of the circuit that are far apart along it (road width ~ 45 with walls). */
export function closestApproach(layout) {
  const T = new Track(layout);
  let min = Infinity;
  for (let i = 0; i < T.n; i += 5) for (let j = i + 90; j < T.n; j += 5) {
    if (Math.abs(T.py[i] - T.py[j]) >= 18) continue;
    min = Math.min(min, Math.hypot(T.px[i] - T.px[j], T.pz[i] - T.pz[j]));
  }
  return min;
}

/** @returns {{type:string, zone:string}[]} a track that follows the song, and never crosses itself. */
export function generateFromEvents({ events, totalBeats }) {
  let best = null, bestGap = -1;
  for (let seed = 1; seed <= 60; seed++) {
    const layout = build(events, totalBeats, seed);
    const gap = closestApproach(layout);
    if (gap > bestGap) { best = layout; bestGap = gap; }
    if (gap > MIN_GAP + 10) break;
  }
  return best;
}
