/**
 * Every colour the three.js layer uses, in one place (linear RGB triples 0..1
 * unless noted). The CSS side has its own tokens in src/styles/tokens.css.
 *
 * `COLORS` and the world colours in `HEX` (fog, groundGrid) are *live*: applyTheme()
 * rewrites them in place when a project picks a world (see themes.js), so mesh
 * builders just read them at build time.
 */
export const COLORS = {
  roadA: [0.09, 0.06, 0.2],
  roadB: [0.13, 0.09, 0.28],
  edge: [0.6, 1.0, 0.0],
  center: [0.0, 0.85, 1.0],
  pad: [1.0, 0.85, 0.0],
  pipe: [1.0, 0.17, 0.85],
  rail: [0.5, 1.0, 0.1],
  whoop: [0.0, 0.9, 0.75],            // the crest bands on a pump track
  smash: [0.5, 1.0, 1.0],             // sparks of an obstacle an orb shot breaks (not themed)
};

/** Hex colours for solid meshes. */
export const HEX = {
  fog: 0x2a0640,
  groundGrid: 0x8a1c9a,
  obstacle: 0x8a1030,
  obstacleEdge: 0xffe600,
  orb: 0x00f0ff,
  bolt: 0x7dfcff,                // an orb shot in flight
  wallPad: 0xffe600,
  wallPadAlt: 0xff8a00,
  wallPadEdge: 0xffffff,
  pintGlass: 0x1a0c08,
  pintRuby: 0x5a1a10,
  pintHead: 0xf6ecd2,
  pintRing: 0xffd23a,
  gateStart: 0x7cff00,
  gateFinish: 0xffffff,
  tap: 0xff2bd6,                 // snare
  hatOrb: 0x39ff88,              // hats: green
  note: 0x4fa8ff,                // melody: blue
  subOrb: 0xff8a00,              // bass: orange
  hurdle: 0xff3b6b,
  driftTier: [0x4fa8ff, 0xff8a00, 0xff2bd6],     // the spark colour of each drift charge tier
  rhythmHat: 0xff4fd8,
  rhythmBass: 0x20e0ff,
  rhythmKick: 0xffffff,
  portalGhost: 0x4a6cff,
  portalTablet: 0xe8202a,
  portalHalo: 0x7cf6ff,
  flame: 0x66ffff,
  flameBoost: 0xffe600,
  cursor: 0xffe600,
};

/** Blend two colour triples. */
export const mixColor = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Copy a resolved theme (themes.js) into the live palette. */
export function applyTheme(theme) {
  for (const key of ['roadA', 'roadB', 'edge', 'center', 'pipe', 'rail']) COLORS[key] = theme[key];
  HEX.fog = theme.fog;
  HEX.groundGrid = theme.grid;
}
