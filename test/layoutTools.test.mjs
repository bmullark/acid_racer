import { test } from 'node:test';
import assert from 'node:assert/strict';
import { piecesToFillSong, piecesTrimmedToSong, finishTime } from '../src/ui/layoutTools.js';
import { Track } from '../src/sim/track.js';
import { unitsToSeconds } from '../src/sim/tempo.js';
import { pieces } from './helpers.mjs';

const BPM = 120;
const song = (finishBeat) => ({ offset: 0.1, duration: 200, finishBeat });

test('FILL TO SONG fills a library song to its finish (where the outro starts), and a song with none to its end', () => {
  const start = pieces('straight', 'straight');
  for (const [s, end] of [[song(300), 0.1 + 300 * 0.5], [song(null), 200]]) {
    assert.equal(finishTime(s, BPM), end);
    const filled = piecesToFillSong(start, new Track(start), s, BPM);
    const ends = 0.1 + unitsToSeconds(new Track(filled).length, BPM);
    assert.ok(Math.abs(ends - end) < 8, `ends at ${ends.toFixed(1)}s, finish ${end}s`);
  }
});

test('TRIM TO SONG cuts a track back to the finish', () => {
  const long = pieces(...Array(200).fill('straight'));
  const trimmed = piecesTrimmedToSong(long, song(300), BPM);
  assert.ok(0.1 + unitsToSeconds(new Track(trimmed).length, BPM) <= finishTime(song(300), BPM));
  assert.ok(trimmed.length < long.length);
});
