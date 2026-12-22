import { RUNOFF_LEN } from '../sim/constants.js';
import { Track } from '../sim/track.js';
import { unitsToSeconds } from '../sim/tempo.js';

const STRAIGHT_LEN = 40;

/** Seconds into the song where the race should end: where a library song's outro starts (so it plays over the results), else the song's end. */
export const finishTime = (song, bpm) => (song.finishBeat ? song.offset + (song.finishBeat * 60) / bpm : song.duration);

/** Extra straights that make the track reach the song's finish. Returns the new piece list, or null if already long enough. */
export function piecesToFillSong(pieces, track, song, bpm) {
  const have = song.offset + unitsToSeconds(track.length, bpm);
  let need = finishTime(song, bpm) - have - (song.finishBeat ? 0 : unitsToSeconds(RUNOFF_LEN, bpm) * 0.5);
  if (need <= 0) return null;
  const per = unitsToSeconds(STRAIGHT_LEN, bpm);
  const added = [];
  while (need > per * 0.5) { added.push({ type: 'straight', zone: 'none' }); need -= per; }
  return [...pieces, ...added];
}

/** Drop pieces from the end until the track no longer runs past the song's finish. */
export function piecesTrimmedToSong(pieces, song, bpm) {
  const trimmed = pieces.slice();
  const endTime = () => song.offset + unitsToSeconds(new Track(trimmed).length, bpm);
  while (trimmed.length > 1 && endTime() > finishTime(song, bpm)) trimmed.pop();
  return trimmed;
}
