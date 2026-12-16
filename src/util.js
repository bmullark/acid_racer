import { BEAT_UNITS } from './sim/pieces.js';

/** Seconds a stretch of track takes at cruise speed for a given tempo. */
export const unitsToSeconds = (units, bpm) => (units / BEAT_UNITS) * (60 / bpm);
export const secondsToUnits = (sec, bpm) => (sec * bpm * BEAT_UNITS) / 60;

export function fmtTime(t) {
  if (!isFinite(t)) return '--:--';
  const sign = t < 0 ? '-' : '';
  t = Math.abs(t);
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${sign}${m}:${String(s).padStart(2, '0')}`;
}
export function fmtTimeMs(t) {
  const m = Math.floor(t / 60), s = t % 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const $ = (id) => document.getElementById(id);
