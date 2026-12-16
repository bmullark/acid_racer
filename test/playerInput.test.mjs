import test from 'node:test';
import assert from 'node:assert/strict';
import { PlayerInput } from '../src/race/playerInput.js';

const make = (extra = {}) => new PlayerInput({ onExit() {}, onRestart() {}, isAirborne: () => false, ...extra });

test('setKey drives steering and pedals exactly like the keyboard', () => {
  const input = make();
  input.setKey('ArrowRight', true);
  input.setKey('ArrowUp', true);
  const held = input.read();
  assert.equal(held.steer, 1);
  assert.ok(held.speedMul > 1);
  input.setKey('ArrowRight', false);
  assert.equal(input.read().steer, 0);
});

test('a touch tap on HOP queues one hop; FIRE queues one shot', () => {
  const input = make();
  input.setKey('Space', true);
  input.setKey('Space', false);
  input.setKey('KeyF', true);
  const first = input.read();
  assert.equal(first.hop, true);
  assert.equal(first.fire, true);
  const second = input.read();
  assert.equal(second.hop, false);
  assert.equal(second.fire, false);
});

test('DRIFT held on the ground drifts; HOP pressed in the air spins', () => {
  const input = make();
  input.setKey('ShiftLeft', true);
  assert.equal(input.read().drift, true);
  const air = make({ isAirborne: () => true });
  air.setKey('Space', true);
  assert.equal(air.read().trick, true);
});

test('Escape on the touch EXIT path calls onExit', () => {
  let exited = 0;
  const input = make({ onExit: () => exited++ });
  input.setKey('Escape', true);
  assert.equal(exited, 1);
});
