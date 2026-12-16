import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Track } from '../src/sim/track.js';
import { loopAngle } from '../src/sim/loop.js';
import { LOOP_DRIFT } from '../src/sim/constants.js';
import { pieces, runShip, cruise } from './helpers.mjs';

const course = pieces('straight', 'straight', 'loopR', 'straight', 'steepup', 'steepdown', 'sweepL', 'sweepR', 'loopL', 'straight');

test('a loop returns to the same height and forward position, shifted sideways by its drift', () => {
  const T = new Track(pieces('straight', 'loopR', 'straight'));
  const [a, b] = T.pieceRange(1);
  const entry = T.sample(a, T.makeSample()), exit = T.sample(b, T.makeSample());
  assert.ok(Math.abs(exit.y - entry.y) < 0.2, 'same height');
  assert.ok(Math.abs(exit.z - entry.z) < 0.5, 'same forward position');
  assert.ok(Math.abs(exit.x - entry.x - LOOP_DRIFT) < 0.5, 'drifts right by LOOP_DRIFT');
});

test('a loop leaves the road upside down at the top and the loop is tall', () => {
  const T = new Track(pieces('straight', 'loopR', 'straight'));
  const [a, b] = T.pieceRange(1);
  const top = T.sample((a + b) / 2, T.makeSample());
  assert.ok(top.nY < -0.95, 'normal points down at the top');
  assert.ok(Math.abs(Math.abs(loopAngle(top)) - Math.PI) < 0.2, 'loop angle is half way round');
  assert.ok(top.y - T.sample(a).y > 20, 'tall enough to feel like a loop');
});

test('the exit of a loop clears the road before it (no overlap)', () => {
  const T = new Track(pieces('straight', 'straight', 'loopR', 'straight', 'straight'));
  const [a] = T.pieceRange(2);
  const before = T.sample(a - 10, T.makeSample()), after = T.sample(a + 90, T.makeSample());
  assert.ok(Math.hypot(after.x - before.x, after.z - before.z) > 20);
});

test('a ship rides loops, steep climbs and sweeps without crashing or falling off', () => {
  const T = new Track(course);
  const r = runShip(T, cruise);
  assert.ok(r.ship.finished, 'finished');
  assert.equal(r.respawn, 0);
  assert.equal(r.crash, 0);
});

test('the ship is upside down at the top of a loop', () => {
  const T = new Track(pieces('straight', 'straight', 'loopR', 'straight'));
  const [a, b] = T.pieceRange(2);
  let flipped = false;
  runShip(T, (ship) => { if (ship.s > (a + b) / 2 - 1 && ship.s < (a + b) / 2 + 1) flipped = Math.abs(ship.pitch) > 2.8; return cruise(); });
  assert.ok(flipped);
});

test('steep pieces climb and fall by their full rise and stay steeper than a hill', () => {
  const T = new Track(pieces('straight', 'steepup', 'steepdown', 'straight'));
  const [a, b] = T.pieceRange(1);
  assert.ok(Math.abs(T.sample(b, T.makeSample()).y - T.sample(a, T.makeSample()).y - 30) < 0.5);
  let peak = 0;
  for (let s = a; s < b; s += 2) peak = Math.max(peak, T.sample(s, T.makeSample()).slope);
  const hill = new Track(pieces('straight', 'hillup', 'straight'));
  let hillPeak = 0;
  for (let s = 40; s < 80; s += 2) hillPeak = Math.max(hillPeak, hill.sample(s, hill.makeSample()).slope);
  assert.ok(peak > hillPeak * 1.5, `steep ${peak} vs hill ${hillPeak}`);
});

test('a long sweep banks harder than a 90 and keeps the bobsleigh wall on the outside', () => {
  const sweep = new Track(pieces('straight', 'sweepL', 'straight')), tight = new Track(pieces('straight', 'left90', 'straight'));
  const mid = (T, pi) => { const [a, b] = T.pieceRange(pi); return T.sample((a + b) / 2, T.makeSample()); };
  assert.ok(Math.abs(mid(sweep, 1).bank) > Math.abs(mid(tight, 1).bank) * 1.1);
  assert.ok(mid(sweep, 1).pipeR > 0.6 && mid(sweep, 1).pipeL < 0.05, 'left sweep: wall on the right');
});
