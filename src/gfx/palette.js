/**
 * Every colour the three.js layer uses, in one place (linear RGB triples 0..1
 * unless noted). The CSS side has its own tokens in src/styles/tokens.css.
 */
export const COLORS = {
  roadA: [0.09, 0.06, 0.2],
  roadB: [0.13, 0.09, 0.28],
  edge: [0.6, 1.0, 0.0],
  center: [0.0, 0.85, 1.0],
  pad: [1.0, 0.85, 0.0],
  pipe: [1.0, 0.17, 0.85],
  rail: [0.5, 1.0, 0.1],
};

/** Hex colours for solid meshes. */
export const HEX = {
  fog: 0x2a0640,
  groundGrid: 0x8a1c9a,
  obstacle: 0x8a1030,
  obstacleEdge: 0xffe600,
  orb: 0x00f0ff,
  wallPad: 0xffe600,
  wallPadAlt: 0xff8a00,
  wallPadEdge: 0xffffff,
  pintGlass: 0x1a0c08,
  pintRuby: 0x5a1a10,
  pintHead: 0xf6ecd2,
  pintRing: 0xffd23a,
  gateStart: 0x7cff00,
  gateFinish: 0xffffff,
  flame: 0x66ffff,
  flameBoost: 0xffe600,
  cursor: 0xffe600,
};

/** Blend two colour triples. */
export const mixColor = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
