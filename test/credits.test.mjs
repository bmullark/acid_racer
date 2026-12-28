import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { courseFromSong, trackName } from '../src/race/course.js';
import { soundcloudUrl, songCredits } from '../src/app/credits.js';
import { upsertIndexEntry } from '../tools/lib/songIndex.mjs';
import { readSound, SoundSettings, SOUND_DEFAULTS } from '../src/app/soundSettings.js';

test('only https SoundCloud links become listen links', () => {
  assert.equal(soundcloudUrl({ soundcloud: 'https://soundcloud.com/artist/track' }), 'https://soundcloud.com/artist/track');
  assert.equal(soundcloudUrl({ soundcloud: 'https://on.soundcloud.com/abc' }), 'https://on.soundcloud.com/abc');
  assert.equal(soundcloudUrl({ soundcloud: 'http://soundcloud.com/artist/track' }), null);
  assert.equal(soundcloudUrl({ soundcloud: 'javascript:alert(1)' }), null);
  assert.equal(soundcloudUrl({ soundcloud: 'https://soundcloud.com.evil.example/x' }), null);
  assert.equal(soundcloudUrl({}), null);
  assert.equal(soundcloudUrl(undefined), null);
});

test('re-importing a song keeps hand-added index fields and refreshes measured ones', () => {
  const index = [
    { id: 'a', name: 'A', bpm: 130, soundcloud: 'https://soundcloud.com/x/a' },
    { id: 'b', name: 'B', bpm: 128 },
  ];
  const next = upsertIndexEntry(index, { id: 'a', name: 'A', bpm: 131, beats: 400 });
  assert.deepEqual(next.find((e) => e.id === 'a'), { id: 'a', name: 'A', bpm: 131, beats: 400, soundcloud: 'https://soundcloud.com/x/a' });
  assert.equal(next.length, 2);
  assert.deepEqual(next.map((e) => e.id), index.map((e) => e.id));          // a re-import keeps the song's place
  assert.deepEqual(upsertIndexEntry([], { id: 'c', name: 'C' }), [{ id: 'c', name: 'C' }]);
});

test('song credits keep text sample credits and an AI disclosure, and ignore junk', () => {
  assert.deepEqual(songCredits({ samples: ['John B. Keane', '', 3, null], ai: ' AI placeholder vocal ' }), { samples: ['John B. Keane'], ai: 'AI placeholder vocal' });
  assert.deepEqual(songCredits({ samples: 'not a list', ai: 7 }), { samples: [], ai: null });
  assert.deepEqual(songCredits(undefined), { samples: [], ai: null });
});


test('volume settings: stored values are clamped, junk falls back to the defaults, and the boost starts at half', () => {
  assert.deepEqual(readSound(null), SOUND_DEFAULTS);
  assert.equal(SOUND_DEFAULTS.boost, 0.5);
  assert.deepEqual(readSound({ music: 2, effects: -1, boost: 'loud' }), { music: 1, effects: 0, boost: 0.5 });
});

test('changing a volume saves it and hands it to the audio engine and the radio', () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const seen = {};
  const app = { audio: { setVolumes: (v) => { seen.engine = v; } }, radio: { setVolume: (v) => { seen.radio = v; } } };
  const sound = new SoundSettings(app, storage);
  sound.set('boost', 0.2);
  sound.set('music', 0.6);
  assert.deepEqual(seen.engine, { music: 0.6, effects: 0.8, boost: 0.2 });
  assert.equal(seen.radio, 0.6);
  assert.deepEqual(new SoundSettings(app, storage).values, { music: 0.6, effects: 0.8, boost: 0.2 });
});

test('every library track has a surf spot for a name, while the radio and credits keep the song\'s', async () => {
  const index = JSON.parse(await readFile(new URL('../public/songs/index.json', import.meta.url)));
  for (const entry of index) {
    assert.ok(entry.track && entry.track !== entry.name, entry.id);
    assert.equal(courseFromSong(entry, { name: entry.name, layout: ['straight'] }, null).name, entry.track.toUpperCase());
  }
  assert.equal(new Set(index.map((e) => e.track)).size, index.length);
  assert.equal(trackName({ name: 'No track name' }), 'No track name');
});
