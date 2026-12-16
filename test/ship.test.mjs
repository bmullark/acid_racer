import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Track } from '../src/sim/track.js';
import { Ship } from '../src/sim/ship.js';
import { AIDriver } from '../src/sim/aiDriver.js';
import { pieces, runShip, cruise } from './helpers.mjs';

const course = new Track(pieces('straight', 'booster', 'left45', 'left45', 'straight', 'hillup', 'jump', 'straight', 'right90', 'gauntlet', 'wallride', 'hilldown', 'right45', 'right45', 'jump', 'short', 'booster'));

function aiDrive() {
  const driver = new AIDriver(new Ship('ai', { skill: 1 }), () => 0.5);
  return (ship, t) => { driver.ship = ship; return driver.control(course, ship.s, 1 / 60, t); };
}

for (const bpm of [90, 120, 160]) {
  test(`AI finishes without falling at ${bpm} BPM`, () => {
    const r = runShip(course, aiDrive(), { bpm });
    assert.ok(r.ship.finished);
    assert.equal(r.respawn, 0);
    assert.ok(r.land >= 2, 'lands both jumps');
    assert.ok(r.boost >= 2, 'hits the pads');
  });
}

test('driving dead centre at cruise clears the jumps', () => {
  const r = runShip(course, cruise);
  assert.ok(r.ship.finished);
  assert.equal(r.respawn, 0);
});

test('braking into a jump still makes it (launch assist), no respawn loop', () => {
  const T = new Track(pieces('straight', 'straight', 'jump', 'straight', 'straight'));
  const r = runShip(T, () => ({ steer: 0, speedMul: 0.4, trick: false }), { maxSeconds: 100 });
  assert.ok(r.ship.finished);
  assert.equal(r.respawn, 0);
});

test('a hop clears a gauntlet box; without one you crash', () => {
  const T = new Track(pieces('straight', 'gauntlet', 'straight', 'straight'));
  const box = T.obstacles[0];
  const attempt = (useHop) => {
    const ship = new Ship('h', { isPlayer: true });
    ship.reset(4, 0); ship.vs = 20;
    let crashes = 0, hops = 0;
    while (ship.s < box.s + 12) {
      ship.x = box.x;                                           // drive straight at the box
      const hop = useHop && Math.abs(ship.s - (box.s - 16)) < 0.4 && ship.grounded;
      ship.step(1 / 60, { steer: 0, speedMul: 1, trick: false, hop }, T);
      for (const e of ship.events) { if (e.type === 'crash') crashes++; if (e.type === 'hop') hops++; }
      ship.events.length = 0;
    }
    return { crashes, hops };
  };
  assert.deepEqual(attempt(true), { crashes: 0, hops: 1 });
  assert.ok(attempt(false).crashes >= 1);
});

test('landing a spin gives a trick boost without crashing', () => {
  const r = runShip(course, (ship) => ({ steer: 0, speedMul: 1, trick: !ship.grounded && ship.airTime < 0.5 }), { maxSeconds: 200 });
  assert.ok(r.trick >= 1);
  assert.equal(r.crash, 0);
});

test('the player collects a pint (full boost); the AI ignores it', () => {
  const T = new Track(pieces(...Array(12).fill('straight')), { cues: [{ beat: 20, kind: 'drink' }] });
  const pint = T.pickups.find((q) => q.kind === 'pint');
  const player = new Ship('p', { isPlayer: true }), rival = new Ship('a', {});
  player.reset(8, 0); rival.reset(8, 0);
  let playerGot = 0, rivalGot = 0, peak = 0;
  while (player.s < pint.s + 20) {
    player.x = rival.x = pint.x;
    player.step(1 / 60, cruise(), T); rival.step(1 / 60, cruise(), T);
    playerGot += player.events.filter((e) => e.kind === 'pint').length;
    rivalGot += rival.events.filter((e) => e.kind === 'pint').length;
    peak = Math.max(peak, player.boostEnv);
    player.events.length = rival.events.length = 0;
  }
  assert.equal(playerGot, 1);
  assert.equal(rivalGot, 0);
  assert.ok(peak >= 0.99);
});

test('a respawn never puts you on a jump piece', () => {
  const T = new Track(pieces('straight', 'jump', 'straight'));
  const ship = new Ship('r', { isPlayer: true });
  ship.reset(T.pieceStart[1] + 5, 0);
  ship.step(1 / 60, cruise(), T);
  assert.equal(ship.checkpoint, T.pieceStart[0]);
});
