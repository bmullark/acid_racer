import { RUNOFF_LEN } from '../sim/constants.js';
import { Track } from '../sim/track.js';
import { unitsToSeconds } from '../sim/tempo.js';

const STRAIGHT_LEN = 40;

/** Extra straights that make the track about as long as the song. Returns the new piece list, or null if already long enough. */
export function piecesToFillSong(pieces, track, song, bpm) {
  const have = song.offset + unitsToSeconds(track.length, bpm);
  let need = song.duration - have - unitsToSeconds(RUNOFF_LEN, bpm) * 0.5;
  if (need <= 0) return null;
  const per = unitsToSeconds(STRAIGHT_LEN, bpm);
  const added = [];
  while (need > per * 0.5) { added.push({ type: 'straight', zone: 'none' }); need -= per; }
  return [...pieces, ...added];
}

/** Drop pieces from the end until the track no longer outlasts the song. */
export function piecesTrimmedToSong(pieces, song, bpm) {
  const trimmed = pieces.slice();
  const endTime = () => song.offset + unitsToSeconds(new Track(trimmed).length, bpm);
  while (trimmed.length > 1 && endTime() > song.duration) trimmed.pop();
  return trimmed;
}
