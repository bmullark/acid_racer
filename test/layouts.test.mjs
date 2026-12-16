import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Track } from '../src/sim/track.js';
import { PIECES } from '../src/sim/pieces.js';
import { ZONES } from '../src/sim/zones.js';
import { BEAT_UNITS } from '../src/sim/constants.js';
import layout from '../tools/layouts/john-b-keane.mjs';

const song = JSON.parse(fs.readFileSync(new URL('../public/songs/john-b-keane/song.json', import.meta.url)));

test('John B Keane layout only uses known pieces, zones and items', () => {
  for (const p of layout) {
    assert.ok(PIECES[p.type], `piece ${p.type}`);
    assert.ok(ZONES[p.zone], `zone ${p.zone}`);
    assert.ok(!p.items || p.items === 'orbs');
  }
});

test('John B Keane layout is exactly as long as the song (724 beats)', () => {
  const T = new Track(layout, { cues: song.cues });
  assert.equal(T.length / BEAT_UNITS, Math.round(song.beats));
});

test('the track never crosses itself', () => {
  const T = new Track(layout);
  const MIN_GAP = 45;               // road + wall width
  for (let i = 0; i < T.n; i += 5) for (let j = i + 90; j < T.n; j += 5) {
    const d = Math.hypot(T.px[i] - T.px[j], T.pz[i] - T.pz[j]);
    if (Math.abs(T.py[i] - T.py[j]) < 18) assert.ok(d > MIN_GAP, `samples ${i} and ${j} are ${d.toFixed(0)} apart`);
  }
});

test('every drink cue becomes a pint and none sit on a gauntlet', () => {
  const T = new Track(layout, { cues: song.cues });
  const pints = T.pickups.filter((q) => q.kind === 'pint');
  assert.equal(pints.length, song.cues.filter((c) => c.kind === 'drink').length);
  for (const q of pints) assert.notEqual(PIECES[T.pieces[q.piece].type].kind, 'obst');
});

test('the wormhole is followed by a jump finish', () => {
  const firstWorm = layout.findIndex((p) => p.zone === 'worm');
  const lastWorm = layout.map((p) => p.zone).lastIndexOf('worm');
  assert.ok(firstWorm > 0);
  assert.equal(layout[lastWorm + 1].type, 'jump');
});

// ---------------------------------------------------------------- the generated catalogue
const library = JSON.parse(fs.readFileSync(new URL('../public/songs/index.json', import.meta.url)));
for (const { id } of library.filter((e) => e.id !== 'john-b-keane')) {
  const meta = JSON.parse(fs.readFileSync(new URL(`../public/songs/${id}/song.json`, import.meta.url)));
  const events = JSON.parse(fs.readFileSync(new URL(`../public/songs/${id}/events.json`, import.meta.url)));

  test(`${id}: the generated track is as long as the song, valid, and never crosses itself`, () => {
    const T = new Track(meta.layout);
    assert.equal(meta.layout.length, T.pieces.length, 'every piece is a known piece');
    assert.ok(Math.abs(T.length / 10 - meta.beats) < 3, `track ${T.length / 10} beats vs song ${meta.beats.toFixed(1)}`);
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
