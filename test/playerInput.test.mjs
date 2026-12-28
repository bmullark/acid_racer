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

test('a touch tap on HOP queues one hop; ORB queues one shot when let go', () => {
  const input = make();
  input.setKey('Space', true);
  input.setKey('Space', false);
  input.setKey('KeyF', true);
  input.setKey('KeyF', false);
  const first = input.read();
  assert.equal(first.hop, true);
  assert.equal(first.bolt, true);
  const second = input.read();
  assert.equal(second.hop, false);
  assert.equal(second.bolt, false);
});

test('DRIFT held on the ground drifts; HOP pressed in the air spins', () => {
  const input = make();
  input.setKey('ShiftLeft', true);
  assert.equal(input.read().drift, true);
  const air = make({ isAirborne: () => true });
  air.setKey('Space', true);
  assert.equal(air.read().trick, true);
});

test('a SHIFT held through a drift does not spin the craft over a crest; pressed in the air it does, until it lands', () => {
  let air = false;
  const input = make({ isAirborne: () => air });
  input.setKey('ShiftLeft', true);
  air = true;
  assert.equal(input.read().trick, false);
  input.setKey('ShiftLeft', false);
  input.setKey('ShiftLeft', true);
  assert.equal(input.read().trick, true);
  air = false;
  assert.equal(input.read().trick, false);
  air = true;
  assert.equal(input.read().trick, false);
});

test('the touch DRIFT button (Z) drifts and never spins', () => {
  const input = make({ isAirborne: () => true });
  input.setKey('KeyZ', true);
  const { drift, trick } = input.read();
  assert.equal(drift, true);
  assert.equal(trick, false);
});

test('Escape on the touch EXIT path calls onExit', () => {
  let exited = 0;
  const input = make({ onExit: () => exited++ });
  input.setKey('Escape', true);
  assert.equal(exited, 1);
});

test('the touch stick steers by degrees, and arrow keys still win', () => {
  const input = make();
  input.setAnalogSteer(0.4);
  assert.equal(input.read().steer, 0.4);
  input.setAnalogSteer(3);
  assert.equal(input.read().steer, 1);
  input.setKey('ArrowLeft', true);
  assert.equal(input.read().steer, -1);
  input.reset();
  assert.equal(input.read().steer, 0);
});

test('a touch race holds the throttle; pulling back still brakes', () => {
  const input = make();
  assert.equal(input.read().speedMul, 1);
  input.autoThrottle = true;
  const cruising = input.read().speedMul;
  input.setKey('ArrowUp', true);
  assert.equal(input.read().speedMul, cruising);
  input.setKey('ArrowUp', false);
  input.setKey('ArrowDown', true);
  assert.ok(input.read().speedMul < 1);
});
