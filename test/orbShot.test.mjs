import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ship } from '../src/sim/ship.js';
import { Track } from '../src/sim/track.js';
import { WeaponSystem } from '../src/sim/weaponSystem.js';
import { MAX_ORBS, BOLT_COOL, BOLT_STALL_HITS } from '../src/sim/constants.js';
import { SHOT_IDS, BOLT_ID } from '../src/sim/weapons.js';
import { PlayerInput } from '../src/race/playerInput.js';
import { collectPickups } from '../src/sim/shipInteractions.js';
import { pieces } from './helpers.mjs';

const straight = () => new Track(pieces(...Array(12).fill('straight')));
const shipAt = (s, x = 0, vs = 20) => { const sh = new Ship('s', { isPlayer: true }); sh.reset(s, x); sh.vs = vs; return sh; };
const fly = (w, ships, track, steps = 240) => {
  const events = [];
  for (let i = 0; i < steps && w.bolts.length; i++) events.push(...w.updateBolts(1 / 60, ships, track));
  return events;
};
const input = (extra = {}) => new PlayerInput({ onExit() {}, onRestart() {}, isAirborne: () => false, ...extra });

test('every orb you collect is one shot, and a ship holds at most five', () => {
  const track = new Track(pieces('straight', 'straight'));
  const me = shipAt(40);
  for (const kind of ['orb', 'hat', 'tap', 'note', 'sub', 'wallpad', 'orb', 'hat']) track.addPickup({ kind, s: 40, x: 0, h: 1.2 });
  me.y = track.height(track.sample(40), 0) + 1.2;
  collectPickups(me, track.sample(40), track, []);
  assert.equal(MAX_ORBS, 5);
  assert.equal(me.orbs, MAX_ORBS, 'seven orbs (the wall pad is not one) are capped at five');
});

test('a shot spends one orb, then cools down for a moment', () => {
  const w = new WeaponSystem(), track = straight();
  const me = shipAt(100);
  assert.equal(w.canFireBolt(me), false, 'no orbs');
  me.orbs = 2;
  w.fireBolt(me, track);
  assert.equal(me.orbs, 1);
  assert.equal(w.bolts.length, 1);
  assert.equal(w.canFireBolt(me), false, 'cooling down');
  me.tickTimers(BOLT_COOL + 0.01);
  assert.equal(w.canFireBolt(me), true, 'the cooldown runs out (it used to stay set for the whole race)');
});

test('the bolt flies ahead and strikes the first racer in its lane, and only that one', () => {
  const w = new WeaponSystem(), track = straight();
  const me = shipAt(100), near = shipAt(160), far = shipAt(190), behind = shipAt(60), aside = shipAt(150, 6);
  me.orbs = 1;
  w.fireBolt(me, track);
  const hits = fly(w, [me, near, far, behind, aside], track).filter((e) => e.type === 'hit');
  assert.deepEqual(hits.map((h) => h.ship), [near]);
  assert.equal(near.boltHits, 1);
  assert.ok(near.slowMul < 1 && far.slowMul === 1 && behind.slowMul === 1 && aside.slowMul === 1 && me.slowMul === 1);
  assert.equal(w.bolts.length, 0);
});

test('the third hit on the same racer stalls them, and their count starts again', () => {
  const w = new WeaponSystem(), track = straight();
  const target = shipAt(200, 0, 30);
  const results = [];
  for (let n = 0; n < BOLT_STALL_HITS; n++) {
    w.launchBolt({ s: 150, x: 0, vs: 20, heading: 0 }, track);
    results.push(...fly(w, [target], track).map((e) => e.stalled));
  }
  assert.deepEqual(results, [false, false, true]);
  assert.equal(target.boltHits, 0);
  assert.ok(target.vs < 10 && target.slowMul < 0.3, 'nearly stopped');
});

test('a bolt flies straight: angled out of the nose it leaves the lane and ends in the wall', () => {
  const w = new WeaponSystem(), track = straight();
  const target = shipAt(220);
  w.launchBolt({ s: 100, x: 0, vs: 20, heading: 0.25 }, track);        // nose turned left
  const events = fly(w, [target], track, 600);
  assert.equal(events.length, 0, 'it misses the racer straight ahead');
  assert.equal(w.bolts.length, 0, 'and is gone (into the wall, before its range runs out)');
});

test('on a bend a bolt keeps its line instead of following the road', () => {
  const track = new Track(pieces('straight', 'sharpL', 'sharpL', 'straight'));
  const w = new WeaponSystem();
  const S = track.sample(30);
  w.launchBolt({ s: 30, x: 0, vs: 20, heading: S.yaw }, track);
  let maxX = 0;
  for (let i = 0; i < 240 && w.bolts.length; i++) { w.updateBolts(1 / 60, [], track); if (w.bolts[0]) maxX = Math.max(maxX, Math.abs(w.bolts[0].x)); }
  assert.ok(maxX > 3, `the road bends away under it (drifted ${maxX.toFixed(1)} off the centre line)`);
});

test('a bolt smashes the first obstacle it touches, and the obstacle stays gone', () => {
  const w = new WeaponSystem(), track = straight();
  const cone = track.addObstacle({ s: 160, x: 0.5, reach: 2 });
  const beyond = shipAt(200);
  w.launchBolt({ s: 100, x: 0, vs: 20, heading: 0 }, track);
  const events = fly(w, [beyond], track);
  assert.deepEqual(events.map((e) => e.type), ['smash']);
  assert.equal(events[0].obstacle, cone);
  assert.ok(cone.hitT > 1000);
  assert.equal(beyond.slowMul, 1, 'the shot was spent on the obstacle');
});

test("another player's shot arrives as a bolt that strikes me if I am ahead of them in their line", () => {
  const w = new WeaponSystem(), track = straight();
  const me = shipAt(130);
  w.launchBolt({ s: 100, x: 0.5, vs: 20, heading: 0, id: 'them' }, track);
  const hits = fly(w, [me], track);
  assert.equal(hits.length, 1);
  assert.ok(me.slowMul < 1);
  assert.ok(SHOT_IDS.includes(BOLT_ID));
});

test('tapping F fires an orb shot on release; F with BACK fires the rear weapon instead', () => {
  const tap = input();
  tap.setKey('KeyF', true);
  assert.equal(tap.read().bolt, false, 'not until F is let go');
  tap.setKey('KeyF', false);
  const shot = tap.read();
  assert.equal(shot.bolt, true);
  assert.equal(shot.fire, false);
  assert.equal(tap.read().bolt, false, 'once per tap');

  const backFirst = input();
  backFirst.setKey('ArrowDown', true);
  backFirst.setKey('KeyF', true);
  backFirst.setKey('KeyF', false);
  assert.deepEqual([backFirst.read().fire, backFirst.read().bolt], [true, false]);

  const fFirst = input();
  fFirst.setKey('KeyF', true);
  fFirst.setKey('KeyS', true);
  fFirst.setKey('KeyF', false);
  const rear = fFirst.read();
  assert.equal(rear.fire, true);
  assert.equal(rear.bolt, false, 'pressing BACK while F is down turns the shot into the rear weapon');

  const touch = input();
  touch.setKey('RearFire', true);
  const r = touch.read();
  assert.equal(r.fire, true);
  assert.ok(r.speedMul >= 1, 'the touch REAR button does not brake');
});

test('R does nothing mid-race: the race decides (Race.canRetry, only from the results card)', () => {
  let restarts = 0;
  const i = input({ onRestart: () => restarts++ });
  i.setKey('KeyR', true);
  assert.equal(restarts, 1, 'input passes R on; Race.onRestart ignores it unless the results are up');
});
