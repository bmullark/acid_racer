import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Track } from '../src/sim/track.js';
import { Ship } from '../src/sim/ship.js';
import { WARPS } from '../src/sim/constants.js';
import { WeaponSystem } from '../src/sim/weaponSystem.js';
import { resolveWeapon, WEAPONS } from '../src/sim/weapons.js';
import { resolveTheme, THEMES } from '../src/gfx/themes.js';
import { pieces, piece, runShip, cruise } from './helpers.mjs';

const shipAt = (name, s, x = 0) => { const sh = new Ship(name); sh.reset(s, x); return sh; };

// ---------------------------------------------------------------- weapons
test('the exhaust slows ships behind the shooter, inside range, and spares those ahead', () => {
  const w = new WeaponSystem({ id: 'exhaust', cost: 3 });
  const me = shipAt('me', 200), behind = shipAt('b', 170), far = shipAt('f', 60), ahead = shipAt('a', 230);
  me.charge = 3;
  const victims = w.fire(me, [me, behind, far, ahead]);
  assert.deepEqual(victims, [behind]);
  assert.ok(behind.slowMul < 0.5 && far.slowMul === 1 && ahead.slowMul === 1);
  assert.equal(me.charge, 0);
});

test('firing needs the full charge and respects the cooldown', () => {
  const w = new WeaponSystem({ id: 'exhaust', cost: 3 });
  const me = shipAt('me', 100);
  me.charge = 2;
  assert.equal(w.canFire(me), false);
  me.charge = 3;
  assert.equal(w.canFire(me), true);
  w.fire(me, [me]);
  me.charge = 3;
  assert.equal(w.canFire(me), false, 'cooling down');
});

test('a slowed ship is slower, then recovers', () => {
  const T = new Track(pieces(...Array(8).fill('straight')));
  const free = runShip(T, cruise).seconds;
  let slowed = false;
  const hit = runShip(T, (ship, t) => { if (!slowed && t > 3) { ship.applySlow(0.4, 2); slowed = true; } return cruise(); }).seconds;
  assert.ok(hit > free + 0.5, `${hit} vs ${free}`);
  const ship = shipAt('x', 10); ship.applySlow(0.4, 1);
  for (let i = 0; i < 300; i++) ship.step(1 / 60, cruise(), T);
  assert.ok(ship.slowMul > 0.95);
});

test('an oil slick trips the first rival to roll over it, not its owner straight away', () => {
  const w = new WeaponSystem({ id: 'slick', cost: 3 });
  const me = shipAt('me', 200), rival = shipAt('r', 190);
  me.charge = 3;
  w.fire(me, [me, rival]);
  assert.equal(w.hazards.length, 1);
  me.s = 196; me.grounded = true; rival.grounded = true;
  assert.equal(w.update(0.1, [me]).length, 0, 'owner is exempt while it arms');
  rival.s = w.hazards[0].s; rival.x = w.hazards[0].x;
  const caught = w.update(0.1, [me, rival]);
  assert.equal(caught.length, 1);
  assert.equal(caught[0].ship, rival);
  assert.equal(w.hazards.length, 0);
});

test('weapon settings are clamped and unknown weapons fall back to the exhaust', () => {
  assert.equal(resolveWeapon({ id: 'exhaust', cost: 99 }).cost, 6);
  assert.equal(resolveWeapon({ id: 'exhaust', cost: 0 }).cost, 1);
  assert.equal(resolveWeapon({ id: 'nonsense' }).id, 'exhaust');
  assert.ok(Object.values(WEAPONS).every((d) => d.cost >= 1 && d.slow > 0 && d.slow < 1));
});

test('collecting pints charges the weapon', () => {
  const cues = [100, 110, 120].map((b) => ({ beat: b, kind: 'drink' }));
  const T = new Track(pieces(...Array(130).fill('straight')), { cues });
  const sh = new Ship('p', { isPlayer: true });
  sh.reset(4, 0);
  const lane = (ship) => ({ steer: Math.max(-1, Math.min(1, (T.pickupsNear(ship.s, ship.s + 30).find((q) => q.kind === 'pint' && !ship.got.has(q.id))?.x ?? 0) - ship.x)), speedMul: 1, trick: false });
  for (let i = 0; i < 60 * 160 && sh.charge < 3; i++) { sh.step(1 / 60, lane(sh), T); sh.events.length = 0; }
  assert.equal(sh.charge, 3);
});

// ---------------------------------------------------------------- portals
const portalTrack = (items = 'ghost') => new Track([piece('straight'), piece('straight', { items }), ...Array(5).fill(0).map(() => piece('straight'))]);
const aimAt = (T, kind) => (ship) => {
  const q = T.pickups.find((p) => p.kind === kind);
  return { steer: Math.max(-1, Math.min(1, (q.x - ship.x) * 0.8 - ship.vx * 0.2)), speedMul: 1, trick: false };
};

test('portals are small and sit off-centre, in a different lane per piece', () => {
  const T = portalTrack();
  const portal = T.pickups.find((q) => q.kind === 'portal');
  assert.equal(portal.style, 'ghost');
  assert.ok(Math.abs(portal.x) > 0.5 && Math.abs(portal.x) < 6);
});

test('driving straight past a portal misses it; steering into it triggers the warp', () => {
  const T = portalTrack('tablet');
  const portal = T.pickups.find((q) => q.kind === 'portal');
  const miss = runShip(T, cruise);
  assert.ok(miss.ship.warp === 0 && !miss.ship.got.has(portal.id), 'centre line misses a lane-offset portal');
  const hit = runShip(T, aimAt(T, 'portal'));
  assert.ok(hit.ship.got.has(portal.id), 'aimed at it');
});

test('a warp is a fast, invincible burst that ends by itself and does not move the ship along the track', () => {
  const T = new Track(pieces(...Array(10).fill('straight')));
  const sh = new Ship('p', { isPlayer: true });
  sh.reset(10, 0);
  for (let i = 0; i < 60; i++) { sh.step(1 / 60, cruise(), T); sh.events.length = 0; }
  const normal = sh.vs, before = sh.s;
  sh.enterPortal();
  assert.equal(sh.events.pop().type, 'warp');
  for (let i = 0; i < 90; i++) sh.step(1 / 60, cruise(), T);
  assert.ok(sh.vs > normal * 1.4, `${sh.vs} vs ${normal}`);
  assert.ok(sh.invuln > 0 && sh.warpLevel > 0.9);
  assert.ok(sh.s - before < 80, 'no teleport');
  for (let i = 0; i < 120; i++) sh.step(1 / 60, cruise(), T);
  assert.equal(sh.warp, 0);
  assert.ok(sh.events.some((e) => e.type === 'warpEnd'));
});

test('while warping a ship plows through obstacles', () => {
  const T = new Track(pieces('straight', 'gauntlet', 'gauntlet', 'straight'));
  const sh = new Ship('p', { isPlayer: true });
  sh.reset(4, -4);
  sh.enterPortal();
  let crashed = 0;
  for (let i = 0; i < 60 * 2.3; i++) { sh.step(1 / 60, cruise(), T); crashed += sh.events.filter((e) => e.type === 'crash').length; sh.events.length = 0; }
  assert.equal(crashed, 0);
});

test('the pills differ in strength: cherry, then mitsi, then ghost, in both speed and time', () => {
  const T = new Track(pieces(...Array(20).fill('straight')));
  const ride = (style) => {
    const sh = new Ship('p', { isPlayer: true });
    sh.reset(10, 0); sh.vs = 25;
    sh.enterPortal(style);
    let top = 0, seconds = 0;
    while (sh.warp > 0) { sh.step(1 / 60, cruise(), T); top = Math.max(top, sh.vs); seconds += 1 / 60; }
    return { top, seconds };
  };
  const [cherry, mitsi, ghost] = ['cherry', 'tablet', 'ghost'].map(ride);
  assert.ok(cherry.top < mitsi.top && mitsi.top < ghost.top);
  assert.ok(cherry.seconds < mitsi.seconds && mitsi.seconds < ghost.seconds);
});

test('a weaker pill taken during a stronger one tops it up instead of weakening it', () => {
  const sh = new Ship('p', { isPlayer: true });
  sh.enterPortal('ghost'); sh.warp = 1; sh.enterPortal('cherry');
  assert.equal(sh.warpKind, WARPS.ghost);
  assert.equal(sh.warp, WARPS.ghost.seconds);
});

// ---------------------------------------------------------------- themes
test('a custom colour overrides its part of a preset and leaves the rest', () => {
  const plain = resolveTheme({ preset: 'ice', custom: {} });
  const custom = resolveTheme({ preset: 'ice', custom: { road: '#ff0000' } });
  assert.deepEqual(plain.roadA, THEMES.ice.roadA);
  assert.deepEqual(custom.roadA, [1, 0, 0]);
  assert.deepEqual(custom.skyHorizon, plain.skyHorizon);
});

test('an unknown preset falls back to acid', () => {
  assert.deepEqual(resolveTheme({ preset: 'nope' }).roadA, THEMES.acid.roadA);
});
