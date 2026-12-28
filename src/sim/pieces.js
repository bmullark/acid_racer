/**
 * The piece catalogue the builder lays end to end.
 *
 * Every `len` is a multiple of BEAT_UNITS, so a piece always spans a whole
 * number of beats at cruise speed. That is what lets a track be laid over a song.
 * `kind` selects the surface profile in track.js; `turn` (radians, + = left) bends it;
 * `rise` is the net height change; `bankGain` overrides how hard a turn banks;
 * `jump` (jump pieces) shapes the launch, see constants.js; `loop` makes a full vertical circle that drifts `drift` units sideways so it never meets itself.
 * A loop with `roll` (+1 right, -1 left) is a corkscrew: the road rolls a full turn round a helix of `radius` and carries straight on.
 * A loop with a `turn` is a turning corkscrew: the circle twists round as it climbs, so you come out upright, 90 degrees off.
 */
import { LOOP_DRIFT, CORK_RADIUS, TURN_CORK_DRIFT, SWEEP_BANK_GAIN, LEAP_JUMP } from './constants.js';

const D45 = Math.PI / 4;
const D90 = Math.PI / 2;

export const PIECES = {
  straight: { name: 'Straight',  len: 40, kind: 'road', glyph: '║', color: '#7a5cff' },
  short:    { name: 'Short',     len: 20, kind: 'road', glyph: '│', color: '#6a4cef' },
  left45:   { name: 'Left 45',   len: 40, kind: 'road', turn:  D45, glyph: '↰', color: '#00c8ff' },
  right45:  { name: 'Right 45',  len: 40, kind: 'road', turn: -D45, glyph: '↱', color: '#00c8ff' },
  left90:   { name: 'Left 90',   len: 60, kind: 'road', turn:  D90, glyph: '↲', color: '#00a0e0' },
  right90:  { name: 'Right 90',  len: 60, kind: 'road', turn: -D90, glyph: '↳', color: '#00a0e0' },
  hillup:   { name: 'Hill Up',   len: 40, kind: 'road', rise:  12, glyph: '◢', color: '#ffb000' },
  hilldown: { name: 'Hill Down', len: 40, kind: 'road', rise: -12, glyph: '◣', color: '#ff8000' },
  jump:     { name: 'Jump',      len: 80, kind: 'jump', glyph: '⤴', color: '#ff2bd6' },
  booster:  { name: 'Booster',   len: 40, kind: 'pad',  glyph: '»', color: '#ffe600' },
  wallride: { name: 'Wall Ride', len: 60, kind: 'pipe', glyph: '∪', color: '#b6ff00' },
  gauntlet: { name: 'Gauntlet',  len: 40, kind: 'obst', glyph: '▓', color: '#ff3b3b' },
  // ---- appended later: the order of this table is part of the share-code format (see share/trackCodec.js)
  steepup:   { name: 'Steep Up',   len: 60, kind: 'road', rise:  30, glyph: '⇗', color: '#ffb000' },
  steepdown: { name: 'Steep Down', len: 60, kind: 'road', rise: -30, glyph: '⇘', color: '#ff8000' },
  sweepL:    { name: 'Sweep Left',  len: 120, kind: 'road', turn:  D90, bankGain: SWEEP_BANK_GAIN, glyph: '↶', color: '#00a0e0' },
  sweepR:    { name: 'Sweep Right', len: 120, kind: 'road', turn: -D90, bankGain: SWEEP_BANK_GAIN, glyph: '↷', color: '#00a0e0' },
  loopR:     { name: 'Loop',        len: 80,  kind: 'loop', loop: true, drift:  LOOP_DRIFT, glyph: '◯', color: '#ff2bd6' },
  loopL:     { name: 'Loop (L)',    len: 80,  kind: 'loop', loop: true, drift: -LOOP_DRIFT, glyph: '◯', color: '#d020b0' },
  pump:      { name: 'Pump Track', len: 60,  kind: 'pump', glyph: '≈', color: '#00e5c0' },
  // a 90 in two thirds of the length of left90 / right90: a radius of 25 instead of 38
  sharpL:    { name: 'Sharp Left',  len: 40,  kind: 'road', turn:  D90, glyph: '┐', color: '#00d0ff' },
  sharpR:    { name: 'Sharp Right', len: 40,  kind: 'road', turn: -D90, glyph: '┌', color: '#00d0ff' },
  // a long, high launch: a big floaty jump (ramp, then a wide gap, then a long landing)
  leap:      { name: 'Leap',        len: 120, kind: 'jump', jump: LEAP_JUMP, glyph: '⤴', color: '#ff7bea' },
  // the road rolls right over as it runs straight on: a barrel roll round a helix
  corkR:     { name: 'Corkscrew',     len: 100, kind: 'loop', loop: true, roll:  1, radius: CORK_RADIUS, glyph: '➰', color: '#ff2bd6' },
  corkL:     { name: 'Corkscrew (L)', len: 100, kind: 'loop', loop: true, roll: -1, radius: CORK_RADIUS, glyph: '➰', color: '#d020b0' },
  // a loop that turns 90 degrees as it goes over: no bank, no corner wall (both would point the wrong way upside down)
  corkTurnL: { name: 'Turning Cork L', len: 80, kind: 'loop', loop: true, turn:  D90, drift: -TURN_CORK_DRIFT, bankGain: 0, glyph: '➿', color: '#ff2bd6' },
  corkTurnR: { name: 'Turning Cork R', len: 80, kind: 'loop', loop: true, turn: -D90, drift:  TURN_CORK_DRIFT, bankGain: 0, glyph: '➿', color: '#d020b0' },
};

export const PIECE_IDS = Object.keys(PIECES);

/** Optional per-piece collectables. `portal` names the pill's warp (WARPS in constants.js). */
export const ITEMS = {
  none:   { label: 'NONE' },
  orbs:   { label: 'ORB TRAIL' },
  ghost:  { label: 'GHOST PILL',  portal: 'ghost' },
  tablet: { label: 'MITSI PILL', portal: 'tablet' },
  pint:   { label: 'PINT' },
  cherry: { label: 'CHERRY PILL', portal: 'cherry' },
};
