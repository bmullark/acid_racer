import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Track } from '../src/sim/track.js';
import { UNITS_PER_BEAT } from '../src/sim/constants.js';
// ---------------------------------------------------------------- the generated catalogue
const library = JSON.parse(fs.readFileSync(new URL('../public/songs/index.json', import.meta.url)));
for (const { id } of library) {
  const meta = JSON.parse(fs.readFileSync(new URL(`../public/songs/${id}/song.json`, import.meta.url)));
  const events = JSON.parse(fs.readFileSync(new URL(`../public/songs/${id}/events.json`, import.meta.url)));

  test(`${id}: the generated track is as long as the song, valid, and never crosses itself`, () => {
    const T = new Track(meta.layout);
    assert.equal(meta.layout.length, T.pieces.length, 'every piece is a known piece');
    assert.ok(Math.abs(T.length / UNITS_PER_BEAT - meta.beats) < 3, `track ${(T.length / UNITS_PER_BEAT).toFixed(1)} beats vs song ${meta.beats.toFixed(1)}`);
    assert.ok(meta.layout.every((p) => ['none', 'tunnel', 'echo', 'worm', 'hype'].includes(p.zone)));
    for (let i = 0; i < T.n; i += 5) for (let j = i + 90; j < T.n; j += 5) {
      if (Math.abs(T.py[i] - T.py[j]) < 18) assert.ok(Math.hypot(T.px[i] - T.px[j], T.pz[i] - T.pz[j]) > 45, `samples ${i} and ${j}`);
    }
  });

  test(`${id}: timing and events are sane`, () => {
    assert.ok(meta.offset >= -0.12 && meta.offset <= 0.3, `offset ${meta.offset}`);
    assert.ok(Math.abs(meta.bpm - Math.round(meta.bpm)) < 0.1, `bpm ${meta.bpm} is near a whole tempo`);
    assert.equal(events.tick, 0.25);
    for (const role of ['kick', 'snare', 'hat', 'perc', 'bass', 'synth', 'vocal']) {
      const ticks = events[role].map((e) => (Array.isArray(e) ? e[0] : e));
      assert.deepEqual(ticks, [...ticks].sort((a, b) => a - b), `${role} is in order`);
      assert.ok(ticks.every((t) => t >= 0 && t * events.tick < meta.beats), `${role} is inside the song`);
    }
  });
}
