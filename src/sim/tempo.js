import { BEAT_UNITS } from './constants.js';

/** Seconds a stretch of track takes at cruise speed for a given tempo. */
export const unitsToSeconds = (units, bpm) => (units / BEAT_UNITS) * (60 / bpm);

/** Inverse of unitsToSeconds. */
export const secondsToUnits = (seconds, bpm) => (seconds * bpm * BEAT_UNITS) / 60;
