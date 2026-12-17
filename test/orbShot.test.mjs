import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ship } from '../src/sim/ship.js';
import { Track } from '../src/sim/track.js';
import { WeaponSystem } from '../src/sim/weaponSystem.js';
import { BOLT_COST, MAX_ORBS } from '../src/sim/constants.js';
import { SHOT_IDS, BOLT_ID } from '../src/sim/weapons.js';
import { PlayerInput } from '../src/race/playerInput.js';
import { collectPickups } from '../src/sim/shipInteractions.js';
import { pieces } from './helpers.mjs';

const shipAt = (s, x = 0, vs = 20) => { const sh = new Ship('s', { isPlayer: true }); sh.reset(s, x); sh.vs = vs; return sh; };

test('every orb you collect is a round for the orb shot (wall pads and pints are not)', () => {
  const track = new Track(pieces('straight', 'straight'));
  const me = shipAt(40);
  for (const kind of ['orb', 'hat', 'tap', 'note', 'sub', 'wallpad']) {
    track.addPickup({ kind, s: 40, x: 0, h: 1.2 });
  }
  me.y = track.height(track.sample(40), 0) + 1.2;
  collectPickups(me, track.sample(40), track, []);
  assert.equal(me.orbs, 5);
  assert.ok(me.orbs <= MAX_ORBS);
});

test('a shot costs three orbs and cools down', () => {
  const w = new WeaponSystem();
  const me = shipAt(100);
  me.orbs = BOLT_COST - 1;
  assert.equal(w.canFireBolt(me), false);
  me.orbs = BOLT_COST + 1;
  assert.equal(w.canFireBolt(me), true);
  w.fireBolt(me);
  assert.equal(me.orbs, 1);
  assert.equal(w.bolts.length, 1);
  me.orbs = 9;
  assert.equal(w.canFireBolt(me), false, 'cooling down');
});

test('the bolt flies ahead and slows the first racer in its lane, and only that one', () => {
  const w = new WeaponSystem();
  const me = shipAt(100), near = shipAt(160), far = shipAt(190), behind = shipAt(60), aside = shipAt(150, 8);
  me.orbs = 3;
  w.fireBolt(me);
  const ships = [me, near, far, behind, aside];
  let hits = [];
  for (let i = 0; i < 120 && !hits.length; i++) hits = w.updateBolts(1 / 60, ships);
  assert.deepEqual(hits.map((h) => h.ship), [near]);
  assert.ok(near.slowMul < 1 && far.slowMul === 1 && behind.slowMul === 1 && aside.slowMul === 1 && me.slowMul === 1);
  assert.equal(w.bolts.length, 0);
});

test('a bolt that finds nobody fizzles out', () => {
  const w = new WeaponSystem();
  const me = shipAt(0);
  me.orbs = 3;
  w.fireBolt(me);
  for (let i = 0; i < 600; i++) w.updateBolts(1 / 60, [me]);
  assert.equal(w.bolts.length, 0);
});

test("another player's shot arrives as a bolt that hits me if I am ahead of them in their lane", () => {
  const w = new WeaponSystem();
  const me = shipAt(130);
  w.launchBolt({ s: 100, x: 0.5, vs: 20, id: 'them' });
  let hits = [];
  for (let i = 0; i < 120 && !hits.length; i++) hits = w.updateBolts(1 / 60, [me]);
  assert.equal(hits.length, 1);
  assert.ok(me.slowMul < 1);
});

test('E queues the orb shot, once per press, and the server relays it', () => {
  const input = new PlayerInput({ onExit() {}, onRestart() {}, isAirborne: () => false });
  input.setKey('KeyE', true);
  assert.equal(input.read().bolt, true);
  assert.equal(input.read().bolt, false);
  assert.ok(SHOT_IDS.includes(BOLT_ID));
});
