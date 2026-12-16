import { ZONES } from '../sim/zones.js';

/** CSS colour for a zone's UI chips. */
export function zoneCss(zone) {
  if (zone === 'none') return 'var(--muted)';
  const [r, g, b] = ZONES[zone].color;
  return `rgb(${(r * 255) | 0},${(g * 255) | 0},${(b * 255) | 0})`;
}
