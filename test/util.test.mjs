import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unitsToSeconds, secondsToUnits, songPull } from '../src/sim/tempo.js';
import { UNITS_PER_BEAT, RACE_PACE, BEAT_UNITS, beatToTrackS, SONG_PULL_MAX } from '../src/sim/constants.js';
import { formatClock, formatRaceTime } from '../src/util/format.js';
import { clamp, lerp, seededRandom, smooth, boxBlur } from '../src/util/math.js';

test('tempo conversion round-trips', () => {
  assert.equal(unitsToSeconds(UNITS_PER_BEAT, 120), 0.5);      // one beat at 120 BPM, raced at RACE_PACE
  assert.equal(UNITS_PER_BEAT, BEAT_UNITS * RACE_PACE);
  assert.ok(RACE_PACE > 1.4 && RACE_PACE < 2.1, 'a racer holding throttle and boosting goes about this much faster than cruise');
  assert.ok(Math.abs(secondsToUnits(unitsToSeconds(137, 93), 93) - 137) < 1e-9);
});

test('the song pull: nothing on time or ahead, a little extra speed when behind the song, never more than SONG_PULL_MAX', () => {
  const at = (beat) => beatToTrackS(beat);
  assert.equal(songPull(at(100), 100), 1, 'on time');
  assert.equal(songPull(at(120), 100), 1, 'ahead: a fast racer is never held back');
  assert.equal(songPull(at(99.5), 100), 1, 'within the slack');
  const a = songPull(at(96), 100), b = songPull(at(93), 100);
  assert.ok(a > 1 && b > a, 'further behind, a stronger pull');
  assert.equal(songPull(at(50), 100), 1 + SONG_PULL_MAX);
});

test('formatting', () => {
  assert.equal(formatClock(125), '2:05');
  assert.equal(formatClock(-5), '-0:05');
  assert.equal(formatClock(NaN), '--:--');
  assert.equal(formatRaceTime(65.5), '1:05.50');
});

test('math helpers', () => {
  assert.equal(clamp(5, 0, 1), 1);
  assert.equal(lerp(0, 10, 0.25), 2.5);
  assert.ok(smooth(0, 1, 0.1, 0.1) > 0 && smooth(0, 1, 0.1, 0.1) < 1);
  assert.deepEqual([...boxBlur(Float32Array.from([0, 3, 0]), 1)], [1, 1, 1]);
});

test('seeded random is deterministic and in range', () => {
  const a = seededRandom(7), b = seededRandom(7);
  for (let i = 0; i < 20; i++) { const v = a(); assert.equal(v, b()); assert.ok(v >= 0 && v < 1); }
});
