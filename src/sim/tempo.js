import { UNITS_PER_BEAT } from './constants.js';

/** Seconds of song a stretch of track lasts for a given tempo, raced at RACE_PACE (constants.js). */
export const unitsToSeconds = (units, bpm) => (units / UNITS_PER_BEAT) * (60 / bpm);

/** Inverse of unitsToSeconds. */
export const secondsToUnits = (seconds, bpm) => (seconds * bpm * UNITS_PER_BEAT) / 60;

/** Beats of song a stretch of track lasts. */
export const unitsToBeats = (units) => units / UNITS_PER_BEAT;
