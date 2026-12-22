import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Track } from '../src/sim/track.js';
import { CORK_RADIUS } from '../src/sim/constants.js';
import { pieces, runShip, cruise } from './helpers.mjs';

const ends = (T, pi) => {
  const [a, b] = T.pieceRange(pi);
  return { a, b, entry: T.sample(a, T.makeSample()), top: T.sample((a + b) / 2, T.makeSample()), exit: T.sample(b, T.makeSample()) };
};

/** Closest two points of the centre line at least 60 units apart along it. */
function closest(T) {
  let min = Infinity;
  for (let i = 0; i < T.n; i++) for (let j = i + 30; j < T.n; j++) min = Math.min(min, Math.hypot(T.px[i] - T.px[j], T.py[i] - T.py[j], T.pz[i] - T.pz[j]));
  return min;
}

test('a corkscrew rolls right over and carries straight on: same line, same height, same heading', () => {
  for (const type of ['corkR', 'corkL']) {
    const T = new Track(pieces('straight', type, 'straight'));
    const { a, b, entry, top, exit } = ends(T, 1);
    assert.ok(top.rollC < -0.95 && top.nY < -0.95, `${type} is upside down half way`);
    assert.ok(Math.abs(top.y - entry.y - 2 * CORK_RADIUS) < 0.5, `${type} goes over the top of its helix`);
    assert.ok(Math.abs(exit.y - entry.y) < 0.2 && Math.abs(exit.x - entry.x) < 0.2, `${type} lands back on the line`);
    assert.ok(Math.abs(entry.z - exit.z - (b - a)) < 0.2, `${type} runs straight on`);
    assert.ok(Math.abs(exit.yaw - entry.yaw) < 1e-6, `${type} does not turn`);
  }
});

test('a corkscrew rolls the road: a quarter of the way round, the road is a wall on its outside', () => {
  const T = new Track(pieces('straight', 'corkR', 'straight'));
  const [a, b] = T.pieceRange(1);
  const S = T.sample(a + (b - a) / 4, T.makeSample());
  assert.ok(S.rollS > 0.95 && Math.abs(S.rollC) < 0.1);
  assert.ok(T.height(S, 5) - T.height(S, -5) > 9.5, 'the right edge is up above the left');
  const L = new Track(pieces('straight', 'corkL', 'straight'));
  assert.ok(L.sample(a + (b - a) / 4, L.makeSample()).rollS < -0.95, 'the L one rolls the other way');
});

test('a ship rides corkscrews both ways, glued on, rolling upside down at the top', () => {
  const T = new Track(pieces('straight', 'straight', 'corkR', 'straight', 'corkL', 'straight', 'straight'));
  const [a, b] = T.pieceRange(2);
  let topRoll = 0;
  const r = runShip(T, (ship) => { if (Math.abs(ship.s - (a + b) / 2) < 1) topRoll = Math.abs(ship.roll); return cruise(); });
  assert.ok(r.ship.finished, 'finished');
  assert.equal(r.respawn, 0);
  assert.equal(r.crash, 0);
  assert.ok(topRoll > 2.8, `rolled ${topRoll}`);
});

test('a turning corkscrew goes over the top and comes out level, turned 90 degrees its way', () => {
  for (const [type, sign] of [['corkTurnL', 1], ['corkTurnR', -1]]) {
    const T = new Track(pieces('straight', type, 'straight'));
    const { entry, top, exit } = ends(T, 1);
    assert.ok(top.nY < -0.95, `${type} is upside down at the top`);
    assert.ok(top.y - entry.y > 20, `${type} is tall`);
    assert.ok(Math.abs(exit.y - entry.y) < 0.2, `${type} lands level`);
    assert.ok(Math.abs(exit.yaw - entry.yaw - sign * Math.PI / 2) < 0.1, `${type} turns ${sign > 0 ? 'left' : 'right'}`);
  }
});

test('corkscrews have no bank and no corner wall (they would point the wrong way upside down)', () => {
  for (const type of ['corkR', 'corkTurnL']) {
    const T = new Track(pieces('straight', 'straight', type, 'straight', 'straight'));
    const [a, b] = T.pieceRange(2);
    for (let s = a + 12; s < b - 12; s += 2) {
      const S = T.sample(s, T.makeSample());
      assert.ok(Math.abs(S.bank) < 0.05 && S.pipe < 0.05, `${type} flat at ${s}`);
    }
  }
});

test('no part of a corkscrew comes near the road either side of it', () => {
  for (const type of ['corkR', 'corkTurnR']) {
    const min = closest(new Track(pieces('straight', 'straight', type, 'straight', 'straight', 'straight')));
    assert.ok(min > 20, `${type} closest ${min}`);
  }
});

test('a ship rides turning corkscrews both ways without crashing or falling off', () => {
  const T = new Track(pieces('straight', 'straight', 'corkTurnL', 'straight', 'corkTurnR', 'straight', 'straight'));
  const r = runShip(T, cruise);
  assert.ok(r.ship.finished, 'finished');
  assert.equal(r.respawn, 0);
  assert.equal(r.crash, 0);
});

test('the shipped tracks have 90 degree corners, and some have corkscrews of both kinds', () => {
  const songs = JSON.parse(fs.readFileSync('public/songs/index.json', 'utf8')).map((s) => JSON.parse(fs.readFileSync(`public/songs/${s.id}/song.json`, 'utf8')));
  const nineties = ['left90', 'right90', 'sharpL', 'sharpR', 'sweepL', 'sweepR'];
  for (const song of songs) assert.ok(song.layout.filter((p) => nineties.includes(p.type)).length >= 20, `${song.name} has 90s`);
  const has = (re) => songs.some((song) => song.layout.some((p) => re.test(p.type)));
  assert.ok(has(/^cork[LR]$/), 'a corkscrew');
  assert.ok(has(/^corkTurn/), 'a turning corkscrew');
});
