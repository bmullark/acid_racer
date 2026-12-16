import { mixColor } from './palette.js';

/**
 * Worlds. A theme recolours the sky, fog, ground grid and the road itself, so
 * different races can feel like different places. All values are linear RGB
 * triples (0..1) except `fog` / `grid`, which are hex numbers.
 *
 * A project stores { preset, custom } where `custom` optionally overrides four
 * colours ('#rrggbb'): sky, road, edge, neon. resolveTheme() merges them.
 */
export const THEMES = {
  acid: {
    name: 'ACID', fog: 0x2a0640, grid: 0x8a1c9a,
    skyTop: [0.03, 0.0, 0.14], skyHorizon: [0.55, 0.06, 0.45], skyGround: [0.1, 0.0, 0.22],
    sunTop: [1.0, 0.1, 0.6], sunBottom: [1.0, 0.95, 0.2],
    roadA: [0.09, 0.06, 0.2], roadB: [0.13, 0.09, 0.28], edge: [0.6, 1.0, 0.0], center: [0.0, 0.85, 1.0], pipe: [1.0, 0.17, 0.85], rail: [0.5, 1.0, 0.1],
  },
  ice: {
    name: 'ICE', fog: 0x06243a, grid: 0x3aa0d0,
    skyTop: [0.0, 0.04, 0.18], skyHorizon: [0.1, 0.55, 0.8], skyGround: [0.02, 0.08, 0.2],
    sunTop: [0.6, 0.95, 1.0], sunBottom: [1.0, 1.0, 1.0],
    roadA: [0.05, 0.1, 0.2], roadB: [0.1, 0.18, 0.32], edge: [0.7, 1.0, 1.0], center: [1.0, 1.0, 1.0], pipe: [0.3, 0.7, 1.0], rail: [0.6, 0.9, 1.0],
  },
  inferno: {
    name: 'INFERNO', fog: 0x3a0c04, grid: 0xc23a10,
    skyTop: [0.15, 0.0, 0.03], skyHorizon: [0.9, 0.3, 0.05], skyGround: [0.2, 0.03, 0.02],
    sunTop: [1.0, 0.3, 0.1], sunBottom: [1.0, 0.9, 0.2],
    roadA: [0.14, 0.05, 0.04], roadB: [0.2, 0.08, 0.05], edge: [1.0, 0.8, 0.1], center: [1.0, 0.4, 0.1], pipe: [1.0, 0.3, 0.1], rail: [1.0, 0.6, 0.1],
  },
  toxic: {
    name: 'TOXIC', fog: 0x02200c, grid: 0x1a9a40,
    skyTop: [0.0, 0.05, 0.03], skyHorizon: [0.0, 0.5, 0.2], skyGround: [0.0, 0.1, 0.05],
    sunTop: [0.6, 1.0, 0.2], sunBottom: [0.1, 0.8, 0.3],
    roadA: [0.02, 0.1, 0.06], roadB: [0.04, 0.16, 0.1], edge: [0.3, 1.0, 0.3], center: [0.8, 1.0, 0.2], pipe: [0.1, 0.9, 0.5], rail: [0.4, 1.0, 0.4],
  },
  mono: {
    name: 'MONO', fog: 0x15151a, grid: 0x666677,
    skyTop: [0.02, 0.02, 0.03], skyHorizon: [0.35, 0.35, 0.4], skyGround: [0.05, 0.05, 0.06],
    sunTop: [1.0, 0.2, 0.2], sunBottom: [1.0, 0.8, 0.8],
    roadA: [0.05, 0.05, 0.06], roadB: [0.09, 0.09, 0.11], edge: [0.7, 0.7, 0.78], center: [1.0, 0.2, 0.2], pipe: [0.28, 0.28, 0.36], rail: [0.6, 0.6, 0.7],
  },
};

export const THEME_IDS = Object.keys(THEMES);
export const DEFAULT_THEME = { preset: 'acid', custom: {} };

/** The four colours a project may override, with labels for the UI. */
export const CUSTOM_COLORS = [
  { key: 'sky', label: 'SKY' },
  { key: 'road', label: 'ROAD' },
  { key: 'edge', label: 'EDGE' },
  { key: 'neon', label: 'NEON' },
];

export const hexToRgb = (hex) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
export const rgbToHex = (c) => '#' + c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');
const rgbToNumber = (c) => (Math.round(c[0] * 255) << 16) | (Math.round(c[1] * 255) << 8) | Math.round(c[2] * 255);
const scale = (c, k) => c.map((v) => Math.min(1, v * k));

/** Merge a project's { preset, custom } into a full theme object. */
export function resolveTheme(spec = DEFAULT_THEME) {
  const base = { ...(THEMES[spec.preset] || THEMES.acid) };
  const custom = spec.custom || {};
  if (custom.sky) {
    const sky = hexToRgb(custom.sky);
    base.skyHorizon = sky; base.skyTop = scale(sky, 0.08); base.skyGround = scale(sky, 0.2);
    base.fog = rgbToNumber(scale(sky, 0.35));
  }
  if (custom.road) { base.roadA = hexToRgb(custom.road); base.roadB = mixColor(base.roadA, [1, 1, 1], 0.12); }
  if (custom.edge) { base.edge = hexToRgb(custom.edge); base.rail = mixColor(base.edge, [1, 1, 1], 0.2); }
  if (custom.neon) {
    const neon = hexToRgb(custom.neon);
    base.pipe = neon; base.center = mixColor(neon, [1, 1, 1], 0.4); base.grid = rgbToNumber(scale(neon, 0.6));
    base.sunTop = neon;
  }
  return base;
}

/** The colour pickers' starting values for a preset. */
export function customDefaults(preset) {
  const t = THEMES[preset] || THEMES.acid;
  return { sky: rgbToHex(t.skyHorizon), road: rgbToHex(t.roadA), edge: rgbToHex(t.edge), neon: rgbToHex(t.pipe) };
}
