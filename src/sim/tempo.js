import { UNITS_PER_BEAT, beatToTrackS, SONG_PULL_SLACK, SONG_PULL_FULL, SONG_PULL_MAX } from './constants.js';
import { clamp } from '../util/math.js';

/** Seconds of song a stretch of track lasts for a given tempo, raced at RACE_PACE (constants.js). */
export const unitsToSeconds = (units, bpm) => (units / UNITS_PER_BEAT) * (60 / bpm);

/** Inverse of unitsToSeconds. */
export const secondsToUnits = (seconds, bpm) => (seconds * bpm * UNITS_PER_BEAT) / 60;

/** Beats of song a stretch of track lasts. */
export const unitsToBeats = (units) => units / UNITS_PER_BEAT;

/** Speed multiplier for a racer at track position `s` when the song is at `songBeat`: 1 on time or ahead, up to 1 + SONG_PULL_MAX behind. */
export function songPull(s, songBeat) {
  const behind = (beatToTrackS(songBeat) - s) / UNITS_PER_BEAT;
  return 1 + SONG_PULL_MAX * clamp((behind - SONG_PULL_SLACK) / SONG_PULL_FULL, 0, 1);
}
