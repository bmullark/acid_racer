import test from 'node:test';
import assert from 'node:assert/strict';
import { stickInput, followFinger, STICK_RADIUS } from '../src/ui/touchStick.js';

const R = STICK_RADIUS;

test('a resting thumb does not steer; full travel is full lock', () => {
  assert.equal(stickInput(R * 0.05, 0).steer, 0);
  assert.equal(stickInput(R, 0).steer, 1);
  assert.equal(stickInput(-R * 2, 0).steer, -1);
});

test('steering grows with travel past the dead zone', () => {
  const small = stickInput(R * 0.3, 0).steer, big = stickInput(R * 0.7, 0).steer;
  assert.ok(small > 0 && big > small && big < 1);
  assert.equal(stickInput(-R * 0.7, 0).steer, -big);
});

test('only a firm pull down brakes; pushing up never does', () => {
  assert.equal(stickInput(0, R * 0.3).brake, false);
  assert.equal(stickInput(R * 0.5, R * 0.8).brake, true);
  assert.equal(stickInput(0, -R).brake, false);
  assert.equal(stickInput(R * 0.75, R * 0.65).brake, false, 'a thumb steering hard sags in an arc');
});

test('the base follows a thumb that wanders past the rim', () => {
  const base = { x: 0, y: 0 };
  assert.equal(followFinger(base, { x: R / 2, y: 0 }), base);
  const moved = followFinger(base, { x: R * 3, y: 0 });
  assert.deepEqual(moved, { x: R * 2, y: 0 });
});
