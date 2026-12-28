import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Track } from '../src/sim/track.js';
import { PIECES } from '../src/sim/pieces.js';
import { Ship } from '../src/sim/ship.js';
import { AIDriver } from '../src/sim/aiDriver.js';
import { RhythmSpawner } from '../src/sim/rhythm.js';
import { ReactiveMix } from '../src/audio/reactiveMix.js';
import { classifyBreak, arpRuns } from '../tools/lib/sections.mjs';
import { UNITS_PER_BEAT } from '../src/sim/constants.js';
import { CHARACTERS, CHARACTER_IDS } from '../src/sim/characters.js';
import { pieces, runShip, cruise } from './helpers.mjs';

const root = new URL('../public/songs/', import.meta.url);
const library = JSON.parse(fs.readFileSync(new URL('index.json', root)));
const load = (id) => JSON.parse(fs.readFileSync(new URL(`${id}/song.json`, root)));

const activity = (perBar) => {
  const raw = Float32Array.from(perBar.synth ?? [0, 0, 0, 0]);
  const zeros = Float32Array.from(raw, () => 0);
  return { synth: Object.assign([...raw], { raw }), perc: { raw: Float32Array.from(raw, () => perBar.perc ?? 0) }, hat: { raw: Float32Array.from(raw, () => perBar.hat ?? 0) }, kick: { raw: zeros } };
};

test('a producer reads a breakdown: arpeggio = turns, held pads = airy, drums but no arp = overtake', () => {
  assert.equal(classifyBreak(activity({ synth: [8, 9, 8, 8] }), { start: 0, end: 16 }), 'arp');
  assert.equal(classifyBreak(activity({ synth: [1, 0, 1, 0] }), { start: 0, end: 16 }), 'airy');
  assert.equal(classifyBreak(activity({ synth: [1, 0, 1, 0], hat: 9 }), { start: 0, end: 16 }), 'overtake');
  assert.equal(classifyBreak(activity({ synth: [9, 9, 9, 9] }), { start: 0, end: 8 }), 'overtake', 'a short break is only a breath');
});

test('arpeggio runs inside a drop are found', () => {
  const a = activity({ synth: [0, 9, 9, 9, 9, 0, 0, 12, 0] });
  assert.deepEqual(arpRuns(a), [{ start: 4, end: 20 }]);
});

test('a sharp corner is a 90 in 40 units; a leap is a long high jump that lands', () => {
  assert.equal(PIECES.sharpL.len, 40);
  assert.ok(Math.abs(PIECES.sharpL.turn) === Math.PI / 2 && PIECES.sharpL.turn === -PIECES.sharpR.turn);
  const leap = new Track(pieces('straight', 'straight', 'leap', 'straight', 'straight'));
  const jump = new Track(pieces('straight', 'straight', 'jump', 'straight', 'straight'));
  const r = runShip(leap, cruise);
  assert.ok(r.ship.finished && r.respawn === 0 && r.land >= 1, 'a leap lands and carries on');
  assert.ok(leap.length - jump.length === 40);
  const airtime = (T) => { let best = 0; const ship = new Ship('t', { isPlayer: true }); ship.reset(4, 0); ship.vs = 0; for (let i = 0; i < 6000 && !ship.finished; i++) { ship.step(1 / 60, cruise(), T); best = Math.max(best, ship.airTime); ship.events.length = 0; } return best; };
  assert.ok(airtime(leap) > airtime(jump), 'a leap floats longer than a jump');
});

for (const { id } of library) {
  test(`${id}: the track reaches the song's finish, every racer laps it without falling, and it has sharp corners`, () => {
    const song = load(id);
    const track = new Track(song.layout, { cues: song.cues });
    assert.ok(Math.abs(track.length / UNITS_PER_BEAT - song.finishBeat) <= 0.1, 'the track lasts until the song\'s finish at race pace');
    assert.ok(song.layout.filter((p) => /^sharp/.test(p.type)).length >= 4, 'sharp corners');
    // every character, so the fastest find out if a launch flies them into the next one's gap (they used to respawn before it forever)
    for (const character of CHARACTER_IDS) {
      const driver = new AIDriver(new Ship('ai', { skill: CHARACTERS[character].ai, character }), () => 0.5);
      const r = runShip(track, (ship, t) => driver.control(track, ship.s, 1 / 60, t), { bpm: song.bpm, maxSeconds: 900, ship: driver.ship });
      assert.ok(r.ship.finished, `${character} finishes`);
      assert.ok(r.respawn <= 2, `${character} respawns: ${r.respawn}`);
    }
  });
}

test('the orbs and obstacles are thinned out in a drop, and a breakdown keeps its whole line of hat orbs and no obstacles', () => {
  const song = load('oro-mo-bhadin');
  const events = JSON.parse(fs.readFileSync(new URL('oro-mo-bhadin/events.json', root)));
  const { list } = new RhythmSpawner(events);
  const kept = (zone) => list.filter((e) => RhythmSpawner.keeps(e, zone));
  const orbs = (l) => l.filter((e) => ['tap', 'hat', 'note', 'sub'].includes(e.kind)).length;
  assert.ok(orbs(kept('none')) < orbs(list) * 0.6, 'a drop is thinned');
  const hats = (l) => l.filter((e) => e.kind === 'hat').length;
  assert.equal(hats(kept('tunnel')), hats(list), 'a breakdown keeps the whole curve of hats');
  assert.ok(orbs(kept('tunnel')) < orbs(list) * 0.8, 'and thins the rest');
  assert.ok(kept('tunnel').every((e) => e.kind !== 'hurdle'));
  assert.ok(kept('hype').every((e) => e.kind !== 'hurdle'));
  assert.ok(song.layout.length > 0);
});

test('a jump inside a tunnel does not silence the song: the muffles do not stack', () => {
  const mix = new ReactiveMix();
  const env = { ctx: { currentTime: 0 }, bpm: 130 };
  const base = { speed01: 0.5, boost: 0, crash: 0, wall: 0, scrape: 0, zoneT: 0, vs: 20, rivals: [] };
  const settle = (state) => { mix.reset(); for (let i = 0; i < 200; i++) mix.updateLowpass(0.05, { ...base, ...state }, env); return mix.params.cut; };
  const tunnel = settle({ zone: 'tunnel', air: false, airTime: 0 });
  const tunnelJump = settle({ zone: 'tunnel', air: true, airTime: 2 });
  const openJump = settle({ zone: 'none', air: true, airTime: 2 });
  assert.ok(tunnelJump >= 380 && Math.abs(tunnelJump - tunnel) < 5, `tunnel ${tunnel}, tunnel+jump ${tunnelJump}`);
  assert.ok(openJump > tunnel, 'a jump in the open is still only a gentle dive');
});
