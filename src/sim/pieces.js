// Piece catalogue for the track builder.
// Lengths are multiples of BEAT_UNITS so a piece always spans a whole number of
// beats at cruise speed - that is what lets the builder lay a track over a song.

export const STEP = 2;          // metres between track samples
export const V0 = 20;           // cruise speed (units / sim-second) at 120 BPM
export const BEAT_UNITS = 10;   // track units per beat at cruise speed

const D45 = Math.PI / 4;
const D90 = Math.PI / 2;

// kind drives the slope / surface profile in track.js
export const PIECES = {
  straight: { name: 'Straight',   len: 40, kind: 'road', glyph: '║', color: '#7a5cff' },
  short:    { name: 'Short',      len: 20, kind: 'road', glyph: '│', color: '#6a4cef' },
  left45:   { name: 'Left 45',    len: 40, kind: 'road', turn:  D45, glyph: '↰', color: '#00c8ff' },
  right45:  { name: 'Right 45',   len: 40, kind: 'road', turn: -D45, glyph: '↱', color: '#00c8ff' },
  left90:   { name: 'Left 90',    len: 60, kind: 'road', turn:  D90, glyph: '⮢', color: '#00a0e0' },
  right90:  { name: 'Right 90',   len: 60, kind: 'road', turn: -D90, glyph: '⮣', color: '#00a0e0' },
  hillup:   { name: 'Hill Up',    len: 40, kind: 'road', rise:  12, glyph: '◢', color: '#ffb000' },
  hilldown: { name: 'Hill Down',  len: 40, kind: 'road', rise: -12, glyph: '◣', color: '#ff8000' },
  jump:     { name: 'Jump',       len: 80, kind: 'jump', glyph: '⤴', color: '#ff2bd6' },
  booster:  { name: 'Booster',    len: 40, kind: 'pad',  glyph: '»', color: '#ffe600' },
  wallride: { name: 'Wall Ride',  len: 60, kind: 'pipe', glyph: '∪', color: '#b6ff00' },
  gauntlet: { name: 'Gauntlet',   len: 40, kind: 'obst', glyph: '▓', color: '#ff3b3b' },
};
export const PIECE_IDS = Object.keys(PIECES);

export const ZONES = {
  none:   { name: 'No effect',        short: '—',      color: [0, 0, 0],       note: 'Music plays untouched.' },
  tunnel: { name: 'Tunnel',           short: 'TUNNEL', color: [0.35, 0.25, 1], note: 'Music is muffled under a low-pass filter. Exit opens it up.' },
  echo:   { name: 'Echo Canyon',      short: 'ECHO',   color: [0.1, 0.85, 1],  note: 'Music is fed into a beat-synced delay.' },
  worm:   { name: 'Wormhole',        short: 'WORM',   color: [0.6, 0.2, 1],   note: 'Closed light tube, cockpit view. Music sweeps open as you reach the exit.' },
  hype:   { name: 'Hype Riser',       short: 'RISER',  color: [1, 0.2, 0.75],  note: 'High-pass sweep builds across the piece, then drops open.' },
};
export const ZONE_IDS = Object.keys(ZONES);

export const RUNOFF_LEN = 60;
