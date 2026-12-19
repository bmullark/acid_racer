import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Track } from '../src/sim/track.js';
import { PIECES } from '../src/sim/pieces.js';
import { STEP, beatToTrackS } from '../src/sim/constants.js';
import { pieces } from './helpers.mjs';

const mixed = pieces('straight', 'booster', 'left45', 'left45', 'straight', 'hillup', 'jump', 'straight', 'right90', 'gauntlet', 'wallride', 'hilldown', 'right45', 'right45', 'jump', 'short', 'booster');

test('track length is the sum of its pieces', () => {
  assert.equal(new Track(mixed).length, mixed.reduce((a, p) => a + PIECES[p.type].len, 0));
});

test('surface height never steps between neighbouring solid samples', () => {
  const T = new Track(mixed);
  for (let i = 0; i < T.n - 1; i++) {
    if (T.solid[i] && T.solid[i + 1]) assert.ok(Math.abs(T.py[i + 1] - T.py[i]) < 1.2, `step at sample ${i}`);
  }
});

test('a jump nets out to level ground', () => {
  const T = new Track(mixed);
  const [a, b] = T.pieceRange(mixed.findIndex((p) => p.type === 'jump'));
  assert.ok(Math.abs(T.sample(b - 0.01).y - T.sample(a).y) < 0.2);
});

test('the jump gap is not solid; the ramp is flagged for launch assist', () => {
  const T = new Track(pieces('straight', 'jump', 'straight'));
  const [a] = T.pieceRange(1);
  assert.equal(T.sample(a + 10).ramp, 1);
  assert.equal(T.sample(a + 36).solid, 0);
  assert.equal(T.sample(a + 60).solid, 1);
});

test('banked corners have a wall on the outside only', () => {
  const T = new Track(pieces('straight', 'left90', 'right90', 'straight'));
  const mid = (pi) => { const [a, b] = T.pieceRange(pi); return T.sample((a + b) / 2, T.makeSample()); };
  const left = mid(1), right = mid(2);
  assert.ok(left.pipeR > 0.6 && left.pipeL < 0.05, 'left turn: wall on the right');
  assert.ok(right.pipeL > 0.6 && right.pipeR < 0.05, 'right turn: wall on the left');
});

test('wall rides and corners carry boost pads; orb trails are opt-in', () => {
  const T = new Track([{ type: 'wallride' }, { type: 'left45' }, { type: 'straight', items: 'orbs' }]);
  const kinds = (k) => T.pickups.filter((q) => q.kind === k).length;
  assert.equal(kinds('wallpad'), 3);            // 2 on the wall ride + 1 on the corner
  assert.equal(kinds('orb'), 5);
});

test('pickup ids follow track order', () => {
  const T = new Track([{ type: 'straight', items: 'orbs' }, { type: 'wallride' }]);
  assert.deepEqual(T.pickups.map((q) => q.id), T.pickups.map((_, i) => i));
  assert.ok(T.pickups.every((q, i) => i === 0 || q.s >= T.pickups[i - 1].s));
});

test('one pint per drink cue, placed at its beat', () => {
  const cues = [{ beat: 20, kind: 'drink' }, { beat: 30, kind: 'drink' }, { beat: 33, kind: 'moderation' }];
  const T = new Track(pieces(...Array(24).fill('straight')), { cues });
  const pints = T.pickups.filter((q) => q.kind === 'pint');
  assert.equal(pints.length, 2);
  assert.equal(pints[0].s, beatToTrackS(20));
});

test('samples interpolate between track points', () => {
  const T = new Track(pieces('straight', 'straight'));
  const a = T.sample(10, T.makeSample()), b = T.sample(10 + STEP / 2, T.makeSample());   // sample() reuses one shared object unless you pass your own
  assert.ok(b.z < a.z, 'moving forward decreases z');
});
