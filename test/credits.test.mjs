import { test } from 'node:test';
import assert from 'node:assert/strict';
import { soundcloudUrl, songCredits } from '../src/app/credits.js';
import { upsertIndexEntry } from '../tools/lib/songIndex.mjs';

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
  assert.deepEqual(upsertIndexEntry([], { id: 'c', name: 'C' }), [{ id: 'c', name: 'C' }]);
});

test('song credits keep text sample credits and an AI disclosure, and ignore junk', () => {
  assert.deepEqual(songCredits({ samples: ['John B. Keane', '', 3, null], ai: ' AI placeholder vocal ' }), { samples: ['John B. Keane'], ai: 'AI placeholder vocal' });
  assert.deepEqual(songCredits({ samples: 'not a list', ai: 7 }), { samples: [], ai: null });
  assert.deepEqual(songCredits(undefined), { samples: [], ai: null });
});
