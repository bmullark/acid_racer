import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextStation, tuneInAt } from '../src/audio/radioPlaylist.js';
import { artistOf, listenUrl, ARTIST, ARTIST_URL } from '../src/app/credits.js';

const songs = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

test('the radio never plays the same song twice in a row', () => {
  for (const r of [0, 0.34, 0.5, 0.99]) assert.notEqual(nextStation(songs, 'b', () => r).id, 'b');
  assert.equal(nextStation(songs, 'a', () => 0).id, 'b');
  assert.equal(nextStation(songs, 'a', () => 0.99).id, 'c');
});

test('the radio picks from every song when nothing has played, repeats a lone song, and is silent with none', () => {
  assert.equal(nextStation(songs, undefined, () => 0.99).id, 'c');
  assert.equal(nextStation([{ id: 'a' }], 'a', () => 0.5).id, 'a');
  assert.equal(nextStation([], null, () => 0.5), null);
});

test('the first song is joined somewhere in its first 70%', () => {
  assert.equal(tuneInAt(200, () => 0), 0);
  assert.ok(Math.abs(tuneInAt(200, () => 0.999) - 139.86) < 1e-9);
  assert.equal(tuneInAt(NaN, () => 0.5), 0);
  assert.equal(tuneInAt(Infinity, () => 0.5), 0);
});

test('listening goes to the song on SoundCloud, else to the artist page', () => {
  assert.equal(listenUrl({ soundcloud: 'https://soundcloud.com/yerrmaan/song' }), 'https://soundcloud.com/yerrmaan/song');
  assert.equal(listenUrl({ soundcloud: 'https://evil.example/x' }), ARTIST_URL);
  assert.equal(listenUrl({}), 'https://soundcloud.com/yerrmaan');
});

test('a song is by the artist unless its library entry names someone else', () => {
  assert.equal(artistOf({}), ARTIST);
  assert.equal(artistOf({ artist: 'Rubberbandits' }), 'Rubberbandits');
});

// ---------------------------------------------------------------- entry points (tools/lib/entryPoints.mjs)
import { pickEntryBars, leadBars } from '../tools/lib/entryPoints.mjs';
import { bestLag } from '../tools/lib/align.mjs';

/** Per-bar loudness from a list of [bars, full, low] stretches. */
const song = (...parts) => {
  const full = [], low = [];
  for (const [bars, f, l] of parts) for (let i = 0; i < bars; i++) { full.push(f); low.push(l); }
  return { full, low };
};

test('the radio tunes in at the drops: the bar where the low end comes back', () => {
  const { full, low } = song([16, 4, 2], [24, 10, 10], [6, 3, 1], [40, 10, 10], [10, 6, 2], [32, 10, 10], [16, 3, 1]);
  assert.deepEqual(pickEntryBars(full, low), [16, 46, 96]);
});

test('the radio tunes in a couple of seconds before a drop, in whole bars', () => {
  assert.equal(leadBars(132), 2);              // 2 bars = 3.6 s
  assert.equal(leadBars(90), 1);               // 1 bar = 2.7 s
  assert.equal(leadBars(174), 2);
});

test('drops off the 8-bar grid are found too, and none land in the last 20% of the song', () => {
  const { full, low } = song([20, 4, 1], [30, 10, 10], [16, 4, 1], [14, 10, 10]);        // drops at bars 20 and 66 (of 80)
  assert.deepEqual(pickEntryBars(full, low), [20, 40]);                                     // 66 is past 80%: a loud phrase start fills in
});

test('a song with no drops gets loud phrase starts, at least 16 bars apart', () => {
  const { full, low } = song([64, 10, 10]);
  const bars = pickEntryBars(full, low);
  assert.ok(bars.length >= 2);
  bars.forEach((b, i) => { assert.equal(b % 8, 0); if (i) assert.ok(b - bars[i - 1] >= 16); });
});

test('entry points stored with a song are used; out-of-range ones are ignored', () => {
  assert.equal(tuneInAt(200, () => 0.99, [30, 90]), 90);
  assert.equal(tuneInAt(200, () => 0, [30, 90]), 30);
  assert.equal(tuneInAt(200, () => 0.5, [250, -1, 'x']), 70);
  assert.equal(tuneInAt(NaN, () => 0, [42]), 42);
});

// ---------------------------------------------------------------- release edits (tools/lib/align.mjs)
test('a release edit is found inside the bounce of the whole set', () => {
  const whole = Float32Array.from({ length: 600 }, (_, i) => Math.sin(i * 0.37) + Math.sin(i * 0.051) * 2);
  assert.equal(bestLag(whole, whole.slice(230, 400)).lag, 230);
  assert.equal(bestLag(whole, whole.slice(0, 200)).lag, 0);
});
