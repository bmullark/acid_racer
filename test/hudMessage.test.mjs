import test from 'node:test';
import assert from 'node:assert/strict';
import { HudMessage, IMPORTANT } from '../src/race/hudMessage.js';

test('a pill shout stays up through boost messages, and gives way to a crash or another pill', () => {
  const m = new HudMessage();
  m.show('BOOST!', 0.7);
  m.show('YUUUPPP', 2.6, IMPORTANT);
  m.show('DRIFT BOOST I', 0.9);
  assert.equal(m.text, 'YUUUPPP');
  m.update(2);
  m.show('BOOST!', 0.7);
  assert.equal(m.text, 'YUUUPPP');
  m.show('CRASH!', 1, IMPORTANT);
  assert.equal(m.text, 'CRASH!');
});

test('once an important message is over, ordinary ones show again', () => {
  const m = new HudMessage();
  m.show('YUUUPPP', 2.6, IMPORTANT);
  m.update(2.7);
  assert.equal(m.text, '');
  m.show('BOOST!', 0.7);
  assert.equal(m.text, 'BOOST!');
  m.show('SMASH!', 0.8);
  assert.equal(m.text, 'SMASH!');
});
