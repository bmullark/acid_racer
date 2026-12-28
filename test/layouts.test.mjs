import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Track } from '../src/sim/track.js';
import { PIECES } from '../src/sim/pieces.js';
import { UNITS_PER_BEAT } from '../src/sim/constants.js';
import { Ship } from '../src/sim/ship.js';
import { AIDriver } from '../src/sim/aiDriver.js';
import { CHARACTERS } from '../src/sim/characters.js';
import { placeSongItems } from '../tools/lib/songItems.mjs';
import { runShip } from './helpers.mjs';
// ---------------------------------------------------------------- the generated catalogue
const library = JSON.parse(fs.readFileSync(new URL('../public/songs/index.json', import.meta.url)));
for (const { id } of library) {
  const meta = JSON.parse(fs.readFileSync(new URL(`../public/songs/${id}/song.json`, import.meta.url)));
  const events = JSON.parse(fs.readFileSync(new URL(`../public/songs/${id}/events.json`, import.meta.url)));

  test(`${id}: the generated track runs to the song's finish (where the outro starts), valid, and never crosses itself`, () => {
    const T = new Track(meta.layout);
    assert.equal(meta.layout.length, T.pieces.length, 'every piece is a known piece');
    assert.ok(Math.abs(T.length / UNITS_PER_BEAT - meta.finishBeat) < 0.1, `track ${(T.length / UNITS_PER_BEAT).toFixed(1)} beats vs finish ${meta.finishBeat}`);
    assert.ok(meta.finishBeat <= meta.beats + 2 && meta.finishBeat >= meta.beats * 0.6, `finish ${meta.finishBeat} of ${meta.beats.toFixed(0)} beats`);
    assert.ok(meta.layout.every((p) => ['none', 'tunnel', 'echo', 'worm', 'hype'].includes(p.zone)));
    // road between launches, or a fast ship flies off one into the next one's gap (and respawns before it, forever)
    let since = 99;
    for (const { type } of meta.layout) {
      if (type === 'leap' || type === 'jump') { assert.ok(since >= 160, `only ${since} units of road before a ${type}`); since = 0; } else since += PIECES[type].len;
    }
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

const load = (id) => JSON.parse(fs.readFileSync(new URL(`../public/songs/${id}/song.json`, import.meta.url)));
const PORTAL_SONGS = ['double-dropping-yokes', 'drowsie-maggie', 'oro-mo-bhadin'];

for (const { id } of library) {
  test(`${id}: ${PORTAL_SONGS.includes(id) ? 'cherries, mitsis and ghosts' : 'pints'} all along the track`, () => {
    const meta = load(id), T = new Track(meta.layout, { cues: meta.cues });
    const count = (style) => T.pickups.filter((q) => (style === 'pint' ? q.kind : q.style) === style).length;
    if (PORTAL_SONGS.includes(id)) {
      for (const pill of ['cherry', 'tablet', 'ghost']) assert.ok(count(pill) >= 3, `${count(pill)} of ${pill}`);
    } else assert.ok(count('pint') >= 8, `${count('pint')} pints`);
    const again = placeSongItems(id, meta.layout, meta.cues);
    assert.deepEqual(again, meta.layout, 'placing them again changes nothing');
  });
}

for (const id of PORTAL_SONGS) test(`${id}: every racer can hit every portal without the warp throwing them off`, () => {
  const meta = load(id);
  const T = new Track(meta.layout, { cues: meta.cues });
  const portals = T.pickups.filter((q) => q.kind === 'portal');
  for (const [character, { ai }] of Object.entries(CHARACTERS)) for (const portal of portals) {
    const ship = new Ship('t', { character, skill: ai });
    const driver = new AIDriver(ship, () => 0.5);
    const end = portal.s + 900;
    const drive = (sh, t) => {
      if (sh.s > end) sh.finished = true;
      const input = driver.control(T, sh.s, 1 / 60, t);
      const aiming = portal.s - sh.s > 0 && portal.s - sh.s < 90;
      return aiming ? { ...input, steer: Math.max(-1, Math.min(1, (portal.x - sh.x) * 0.55 - sh.vx * 0.3)) } : input;
    };
    const run = runShip(T, drive, { bpm: meta.bpm, start: portal.s - 250, startSpeed: 60, ship });
    assert.ok(ship.got.has(portal.id), `${character} hits the ${portal.style}`);
    assert.equal(run.respawn, 0, `${character} stays on the road after the ${portal.style}`);
  }
});

test('double-dropping-yokes: a ghost then a pill, each just before one of its back-to-back drops', () => {
  const { layout } = load('double-dropping-yokes');
  for (const [pi, items] of [[98, 'ghost'], [113, 'tablet']]) {
    assert.equal(layout[pi].items, items);
    assert.ok(layout.slice(pi + 1, pi + 3).some((p) => p.type === 'booster'), 'the drop is next');
  }
});
