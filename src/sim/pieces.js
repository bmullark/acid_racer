/**
 * The piece catalogue the builder lays end to end.
 *
 * Every `len` is a multiple of BEAT_UNITS, so a piece always spans a whole
 * number of beats at cruise speed. That is what lets a track be laid over a song.
 * `kind` selects the surface profile in track.js; `turn` (radians, + = left) bends it.
 */
const D45 = Math.PI / 4;
const D90 = Math.PI / 2;

export const PIECES = {
  straight: { name: 'Straight',  len: 40, kind: 'road', glyph: '║', color: '#7a5cff' },
  short:    { name: 'Short',     len: 20, kind: 'road', glyph: '│', color: '#6a4cef' },
  left45:   { name: 'Left 45',   len: 40, kind: 'road', turn:  D45, glyph: '↰', color: '#00c8ff' },
  right45:  { name: 'Right 45',  len: 40, kind: 'road', turn: -D45, glyph: '↱', color: '#00c8ff' },
  left90:   { name: 'Left 90',   len: 60, kind: 'road', turn:  D90, glyph: '⮢', color: '#00a0e0' },
  right90:  { name: 'Right 90',  len: 60, kind: 'road', turn: -D90, glyph: '⮣', color: '#00a0e0' },
  hillup:   { name: 'Hill Up',   len: 40, kind: 'road', rise:  12, glyph: '◢', color: '#ffb000' },
  hilldown: { name: 'Hill Down', len: 40, kind: 'road', rise: -12, glyph: '◣', color: '#ff8000' },
  jump:     { name: 'Jump',      len: 80, kind: 'jump', glyph: '⤴', color: '#ff2bd6' },
  booster:  { name: 'Booster',   len: 40, kind: 'pad',  glyph: '»', color: '#ffe600' },
  wallride: { name: 'Wall Ride', len: 60, kind: 'pipe', glyph: '∪', color: '#b6ff00' },
  gauntlet: { name: 'Gauntlet',  len: 40, kind: 'obst', glyph: '▓', color: '#ff3b3b' },
};

export const PIECE_IDS = Object.keys(PIECES);

/** Optional per-piece collectables. */
export const ITEMS = {
  none: { label: 'NONE' },
  orbs: { label: 'ORB TRAIL' },
};
