import { Track } from '../../src/sim/track.js';
import { findSections, arpRuns, BAR } from './sections.mjs';
import { RACE_PACE } from '../../src/sim/constants.js';

/**
 * Build a track from a song's own instrument events, so the road follows the arrangement:
 *   - the intro drifts in an echo, builds before each drop are risers (hype zone);
 *   - the finish line is where the outro starts: the song's last peak is the race's finish, and the outro plays over
 *     the results (a song whose outro the sections can't find, or that seems to start early, is raced to its end);
 *   - breakdowns (kick drops out) are read like a producer would: an arpeggio is a wormhole of turn after turn,
 *     airy held pads are big floaty leaps, anything else is a tunnel of open road and orb trails to overtake on;
 *   - each drop gets a booster (or a jump that lands on it); where the bass comes in, a sharp 90 degree corner starts;
 *   - in a drop the dominant instrument chooses the shape: bass -> long banked sweeps, wall rides and sharp S-bends,
 *     hats -> zig-zag corner pairs, hairpins (180s) and switchbacks, percussion -> gauntlets, square corners, hairpins,
 *     steeps and an inversion: a loop, then a corkscrew (a barrel roll that runs straight on), then a turning corkscrew, and round again;
 *   - the last stretch before the song winds down is a wormhole and a jump finish.
 * Pump tracks (rolling whoops, two beats a wave) turn up in calm stretches and flowing drops, where the bass
 * is long and rolling. Every piece is a whole number of beats, so pieces start on bar lines the instruments hit.
 */
export const LEN = { straight: 4, short: 2, left45: 4, right45: 4, left90: 6, right90: 6, sharpL: 4, sharpR: 4, leap: 12, hillup: 4, hilldown: 4, steepup: 6, steepdown: 6, jump: 8, booster: 4, wallride: 6, gauntlet: 4, sweepL: 12, sweepR: 12, loopR: 8, loopL: 8, pump: 6, corkR: 10, corkL: 10, corkTurnL: 8, corkTurnR: 8 };
const TURN = { left45: 45, right45: -45, left90: 90, right90: -90, sharpL: 90, sharpR: -90, sweepL: 90, sweepR: -90, corkTurnL: 90, corkTurnR: -90 };
const MAX_HEADING = 90;
const MIN_GAP = 45;
const WORM_BEATS = 40;
const JUMP_COOLDOWN = 24;
const LOOP_COOLDOWN = 56;
const HAIRPIN_COOLDOWN = 48;     // hairpins double the road back, so too many and a long track wanders onto itself

// Sequences are written turning left; `mirror` flips them. Each is an array of piece types.
// a hairpin is two sharps the same way with a straight between: its legs pass 92 apart, so a jog just before it
// (a 45 pair) still leaves the return leg clear of the road (with a short between they were 70 apart, and that was not);
// a switchback is a hairpin there and back again, like a mountain pass
const HAIRPIN = ['sharpL', 'straight', 'sharpL'];
const SWITCHBACK = [...HAIRPIN, 'straight', 'sharpR', 'straight', 'sharpR'];
const HAIRPIN_OUT = [...HAIRPIN, 'sharpR'];
const HAIRPINS = new Set([HAIRPIN, SWITCHBACK, HAIRPIN_OUT]);
const CALM = [['straight', 'leap'], ['pump', 'short'], ['straight'], ['short', 'short'], ['left45', 'right45'], ['hillup', 'hilldown'], ['straight', 'straight'], ['short', 'straight', 'short'], ['sharpL', 'straight']];
const BUILD = [['straight', 'straight'], ['booster', 'straight'], ['left45', 'right45']];
const FLOW = [['pump', 'short'], ['pump', 'straight'], ['sweepL'], ['wallride', 'short'], ['wallride', 'wallride'], ['booster', 'wallride', 'short'], ['sharpL', 'straight', 'sharpR']];
const ZIGZAG = [['left45', 'right45'], ['left45', 'right45', 'left45', 'right45'], ['sharpL', 'sharpR'], ['sharpL', 'straight', 'sharpR'], ['booster', 'left45', 'right45'], HAIRPIN, SWITCHBACK];
const PUNCH = [['pump', 'straight'], ['gauntlet', 'straight'], ['steepup', 'steepdown'], ['hillup', 'hilldown', 'booster'], ['booster', 'straight'], ['sharpL', 'short', 'sharpR'], ['sharpL', 'booster', 'sharpR'], HAIRPIN];
// breakdowns, by kind (see sections.mjs): turn after turn / floaty leaps / open road with orbs
const ARP = [['sharpL', 'sharpR'], ['left45', 'right45', 'left45', 'right45'], ['sharpL', 'sharpR', 'left45', 'right45'], ['left45', 'sharpR'], HAIRPIN, SWITCHBACK];
const AIRY = [['leap', 'straight'], ['straight', 'leap'], ['leap', 'short', 'short'], ['hillup', 'leap']];
const OVERTAKE = [['straight', 'straight'], ['left45', 'right45'], ['straight', 'left45', 'right45'], ['straight', 'straight', 'short'], ['straight', 'sharpL']];
const ARP_DROP = [['sharpL', 'sharpR', 'sharpL', 'sharpR'], ['left45', 'sharpR', 'left45', 'sharpR'], ['sharpL', 'right45', 'left45', 'sharpR'], HAIRPIN_OUT];

/** The n-th inversion of a drop, written turning left: loop, corkscrew, turning corkscrew (if its 90 keeps the heading in bounds). */
function inversion(n, headingAfterTurn, room) {
  const want = ['loopL', 'corkL', Math.abs(headingAfterTurn) <= MAX_HEADING ? 'corkTurnL' : 'corkL'][n % 3];
  return LEN[want] <= room ? want : 'loopL';
}

const beatsOf = (seq) => seq.reduce((a, t) => a + LEN[t], 0);
const flip = (t) => (t.includes('Left') ? t.replace('Left', 'Right') : t.includes('Right') ? t.replace('Right', 'Left') : /^left/.test(t) ? t.replace('left', 'right') : /^right/.test(t) ? t.replace('right', 'left') : t === 'sharpL' ? 'sharpR' : t === 'sharpR' ? 'sharpL' : t === 'sweepL' ? 'sweepR' : t === 'sweepR' ? 'sweepL' : t === 'loopR' ? 'loopL' : t === 'loopL' ? 'loopR' : t.startsWith('cork') ? t.replace(/[LR]$/, (side) => (side === 'L' ? 'R' : 'L')) : t);
const mirror = (seq, left) => (left ? seq : seq.map(flip));
const headingOf = (seq) => seq.reduce((a, t) => a + (TURN[t] || 0), 0);
/** The furthest a sequence swings the heading from where it starts, part-way through (a switchback goes 180 and back). */
const peakHeadingOf = (seq, from) => seq.reduce(([h, peak], t) => [h + (TURN[t] || 0), Math.max(peak, Math.abs(h + (TURN[t] || 0)))], [from, Math.abs(from)])[1];

function seeded(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];
// road between launches: a fast, boosting ship flies ~190 units off a leap, past its landing; if another launch's gap
// is there it falls, respawns before the first, and does it again forever (the fastest AIs did, on three tracks)
const LAUNCHES = new Set(['leap', 'jump']);
const LAUNCH_GAP = 16;            // beats of road after a launch before the next one starts

const breakAt = (S, beat) => S.breaks.find((b) => beat >= b.start && beat < b.end);

/** Which zone is the track in at this beat? */
function zoneAt(beat, S) {
  if (S.worm && beat >= S.worm.start && beat < S.worm.end) return 'worm';
  if (S.builds.some((b) => beat >= b.start && beat < b.end)) return 'hype';
  const brk = breakAt(S, beat);
  if (brk) return brk.kind === 'arp' ? 'worm' : brk.kind === 'airy' ? 'echo' : 'tunnel';
  if (beat < S.introEnd / 2 || beat >= S.outroStart) return 'echo';
  return 'none';
}

/** The loudest instrument of a bar picks the flavour of the road. */
function flavour(activity, bar) {
  const score = { flow: activity.bass[bar] * 1.1, zigzag: activity.hat[bar] + activity.snare[bar] * 0.3, punch: activity.perc[bar] };
  return Object.entries(score).sort((a, b) => b[1] - a[1])[0][0];
}

const raceEnd = (S, totalBeats) => (S.outroStart >= totalBeats * 0.6 ? Math.min(totalBeats, S.outroStart) : totalBeats);

function build(events, totalBeats, seed) {
  const rnd = seeded(seed);
  const S = findSections(events, totalBeats);
  const end = Math.floor(raceEnd(S, totalBeats) / 2) * 2;
  const lastKickBeat = S.outroStart;
  if (lastKickBeat - WORM_BEATS - 8 > S.introEnd + 64) S.worm = { start: lastKickBeat - 8 - WORM_BEATS, end: lastKickBeat - 8 };
  const corners = S.bassEntries.filter((b) => !S.drops.includes(b) && !(S.worm && b >= S.worm.start - 8 && b < S.worm.end + 8) && b < end - 16);
  const landmarks = [...S.drops, ...corners, ...(S.worm ? [S.worm.start, S.worm.end] : [])].sort((a, b) => a - b);

  const arpDrops = arpRuns(S.activity);
  const out = [];
  let beat = 0, heading = 0, sinceJump = JUMP_COOLDOWN, sinceLoop = LOOP_COOLDOWN, sinceHairpin = HAIRPIN_COOLDOWN, inversions = 0;
  const push = (type, items) => { out.push({ type, zone: zoneAt(beat + LEN[type] / 2, S), ...(items ? { items } : {}) }); beat += LEN[type]; heading += TURN[type] || 0; sinceJump += LEN[type]; sinceLoop += LEN[type]; sinceHairpin += LEN[type]; sinceLaunch = LAUNCHES.has(type) ? 0 : sinceLaunch + LEN[type]; };
  const room = () => (landmarks.find((l) => l > beat) ?? end) - beat;
  let sinceLaunch = LAUNCH_GAP;
  const launchOk = (seq) => { let at = sinceLaunch; for (const t of seq) { if (LAUNCHES.has(t) && at < LAUNCH_GAP) return false; at = LAUNCHES.has(t) ? 0 : at + LEN[t]; } return true; };

  while (beat < end) {
    const left = end - beat;
    const bar = Math.min(S.energy.length - 1, Math.floor(beat / BAR));
    const nextDrop = S.drops.find((d) => d >= beat);
    const inWorm = S.worm && beat >= S.worm.start && beat < S.worm.end;

    if (S.worm && beat === S.worm.end - 0 && left >= 8) { push('jump'); sinceJump = 0; continue; }       // jump finish out of the tube
    if (nextDrop !== undefined && nextDrop - beat === 4 && nextDrop > S.introEnd && sinceJump >= JUMP_COOLDOWN && left >= 12 && launchOk(['jump'])) {
      push('jump'); sinceJump = 0; continue;                                                                // lands on the drop
    }
    if (corners.includes(beat) && left >= 12 && Math.abs(heading) <= MAX_HEADING) {
      push(heading > 0 ? 'sharpR' : heading < 0 ? 'sharpL' : (rnd() < 0.5 ? 'sharpL' : 'sharpR'));      // the bass arrives: turn hard
      continue;
    }
    if (S.drops.includes(beat) && !(out.length && out[out.length - 1].type === 'jump')) { push('booster'); continue; }   // the drop's own boost

    const brk = breakAt(S, beat);
    const inBuild = S.builds.some((b) => beat >= b.start && beat < b.end);
    const inArpDrop = arpDrops.some((r) => beat >= r.start && beat < r.end);
    const quiet = beat < S.introEnd || beat >= S.outroStart || !!brk;
    const breakPool = brk && { arp: ARP, airy: AIRY, overtake: OVERTAKE }[brk.kind];
    const pool = inWorm ? [['straight', 'straight'], ['left45', 'right45'], ['straight']] : breakPool || (quiet ? CALM : inBuild ? BUILD : inArpDrop ? ARP_DROP : { flow: FLOW, zigzag: ZIGZAG, punch: PUNCH }[flavour(S.activity, bar)]);
    const orbRoad = brk?.kind === 'overtake';                 // an open road to overtake on, with orb trails to collect
    const wantLeft = heading > MAX_HEADING / 2 ? false : heading < -MAX_HEADING / 2 ? true : rnd() < 0.5;

    let seq = null;
    const loopOk = !quiet && !inArpDrop && !inWorm && !inBuild && sinceLoop >= LOOP_COOLDOWN && room() >= 8 && flavour(S.activity, bar) === 'punch' && rnd() < 0.5;
    if (loopOk) seq = [mirror([inversion(inversions, heading + (wantLeft ? 90 : -90), room())], wantLeft)[0]];
    for (let tries = 0; !seq && tries < 12; tries++) {
      const source = pick(pool, rnd);
      const hairpin = HAIRPINS.has(source);
      if (hairpin && sinceHairpin < HAIRPIN_COOLDOWN) continue;
      const cand = mirror(source, wantLeft);
      if (beatsOf(cand) <= room() && beatsOf(cand) <= left && launchOk(cand) && Math.abs(heading + headingOf(cand)) <= MAX_HEADING + (hairpin ? 0 : 45) && peakHeadingOf(cand, heading) <= 180) seq = cand;
    }
    if (!seq) seq = room() >= 4 ? ['straight'] : ['short'];
    if (/^(loop|cork)/.test(seq[0])) { sinceLoop = 0; inversions++; }
    if (seq[0].startsWith('sharp') && seq[2] === seq[0]) sinceHairpin = 0;
    for (const t of seq) { if (beat + LEN[t] > end) break; push(t, orbRoad && t === 'straight' ? 'orbs' : null); }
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
  // the song is raced at RACE_PACE, so stretch its arrangement to the track's cruise-beat timeline
  const paced = { ...events, tick: events.tick * RACE_PACE }, length = totalBeats * RACE_PACE;
  let best = null, bestGap = -1;
  for (let seed = 1; seed <= 60; seed++) {
    const layout = build(paced, length, seed);
    const gap = closestApproach(layout);
    if (gap > bestGap) { best = layout; bestGap = gap; }
    if (gap > MIN_GAP + 10) break;
  }
  return best;
}
