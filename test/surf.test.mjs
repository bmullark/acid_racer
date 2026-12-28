import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Track } from '../src/sim/track.js';
import { Ship } from '../src/sim/ship.js';
import { airLean } from '../src/sim/attitude.js';
import { fenceSpan } from '../src/sim/crossSection.js';
import { raiseFence } from '../src/sim/fence.js';
import { BASE_HALF_WIDTH, FENCE_GAP, HOVER, V0 } from '../src/sim/constants.js';
import { piece, pieces, runShip, cruise } from './helpers.mjs';

const straights = (n) => Array(n).fill('straight');
const surfOrbs = (T) => T.pickups.filter((q) => q.surf);
const at = (T, s) => T.sample(s, T.makeSample());

// ---------------------------------------------------------------- surf lines
test('banks on the same side share one line that rides up and down without leaving the bank', () => {
  const T = new Track(pieces(...straights(2), 'left45', 'left45', 'left45', ...straights(3)));
  const orbs = surfOrbs(T);
  assert.ok(orbs.length >= 10);
  assert.ok(orbs.every((q) => q.x > 0), 'all on the outside (right) of the left turns');
  assert.ok(T.surfX(100) > 8.5 && T.surfX(140) > 8.5, 'high in the middle of each corner');
  assert.ok(T.surfX(120) < 5, 'down between them');
});

test('an S-bend swings the line from one bank to the other; loops and lone short corners have none', () => {
  const T = new Track(pieces(...straights(2), 'sharpL', 'sharpR', ...straights(3)));
  assert.ok(T.surfX(100) > 7 && T.surfX(140) < -7);
  assert.equal(surfOrbs(new Track(pieces(...straights(2), 'left45', ...straights(3)))).length, 0);
  assert.equal(surfOrbs(new Track(pieces(...straights(2), 'corkTurnL', 'corkTurnR', ...straights(3)))).length, 0);
});

test('a line can be ridden: steering at it collects most of its orbs, and there is open road between lines', () => {
  const T = new Track(pieces(...straights(2), ...Array(6).fill(['sharpL', 'sharpR', 'left45', 'left45', 'right45', 'right45']).flat(), ...straights(3)));
  const orbs = surfOrbs(T);
  const ride = (ship) => { const x = T.surfX(ship.s + 10) ?? 0; return { steer: Math.max(-1, Math.min(1, (x - ship.x) * 0.55 - ship.vx * 0.12)), speedMul: 1.25, trick: false }; };
  const { ship } = runShip(T, ride);
  assert.ok(orbs.filter((q) => ship.got.has(q.id)).length > orbs.length * 0.75);
  assert.ok(orbs.some((q, i) => i && q.s - orbs[i - 1].s >= 300), 'a rest between two lines');
  const rival = runShip(T, ride, { ship: new Ship('ai') }).ship;
  assert.ok(orbs.every((q) => !rival.got.has(q.id)), 'they are the player\'s');
});

// ---------------------------------------------------------------- loops
test('loops have boost pads and carry your speed: you come out no slower than you went in', () => {
  for (const type of ['loopR', 'corkR', 'corkTurnL']) {
    const T = new Track(pieces(...straights(2), type, ...straights(3)));
    const [a, b] = T.pieceRange(2);
    let entry = 0, exit = 0;
    const r = runShip(T, (ship) => { if (ship.s < a) entry = ship.vs; if (ship.s < b) exit = ship.vs; return { ...cruise(), speedMul: 1.25 }; }, { startSpeed: V0 * 1.25 });
    assert.ok(r.boost >= 3, `${type}: ${r.boost} pads`);
    assert.ok(exit > entry * 1.1, `${type}: in at ${entry.toFixed(1)}, out at ${exit.toFixed(1)}`);
  }
});

test('in a loop only the driver moves the craft sideways, and it visibly turns and leans', () => {
  const T = new Track(pieces(...straights(2), 'corkTurnL', ...straights(3)));
  const [a, b] = T.pieceRange(2);
  const ride = (steer) => { const ship = new Ship('t', { isPlayer: true }); ship.reset(a + 10, 0); ship.vs = 30; while (ship.s < (a + b) / 2) ship.step(1 / 60, { ...cruise(), steer }, T); return ship; };
  assert.ok(Math.abs(ride(0).x) < 0.01, 'hands off, it holds its line');
  const right = ride(0.5), left = ride(-0.5);
  assert.ok(right.x > 2 && left.x < -2);
  assert.ok(right.slip < -0.1 && right.tilt < -0.1 && left.slip > 0.1 && left.tilt > 0.1);
});

// ---------------------------------------------------------------- following a bend in the air
test('in the air over a bend the craft leans to the inside, more at the outside edge, and not at all over a straight', () => {
  const T = new Track(pieces(...straights(2), 'sweepL', 'sweepR', ...straights(3)));
  const lean = (s, x = 0) => airLean({ x, vs: 30 }, at(T, s));
  assert.ok(lean(140) > 0.15, 'a left bend: right side up');
  assert.ok(lean(260) < -0.15, 'a right bend: left side up');
  assert.ok(lean(140, 12) > lean(140));
  assert.equal(lean(20), 0);
});

// ---------------------------------------------------------------- fences
const withFence = (types, s) => {
  const T = new Track(types.map((t) => piece(t)));
  raiseFence(T, s);
  return T;
};

test('a fence closes flat road from edge to edge, but leaves a bank open', () => {
  const flat = fenceSpan(at(new Track(pieces(...straights(3))), 60));
  assert.deepEqual(flat, { x: 0, reach: BASE_HALF_WIDTH });
  const T = new Track(pieces(...straights(2), 'sweepL', ...straights(2)));
  const { x, reach } = fenceSpan(at(T, 140));
  assert.ok(x + reach < BASE_HALF_WIDTH, 'open on the outside');
  assert.ok(x - reach <= -BASE_HALF_WIDTH, 'closed on the inside');
});

test('riding the bank goes round a fence; staying low hits it, on the low side of a banked corner too', () => {
  const types = [...straights(2), 'sweepL', ...straights(2)];
  const crashesAt = (x) => { const T = withFence(types, 140); const ship = new Ship('t', { isPlayer: true }); ship.reset(130, x); ship.vs = 30; let n = 0; while (ship.s < 146) { ship.x = x; ship.vx = 0; ship.step(1 / 60, cruise(), T); n += ship.events.filter((e) => e.type === 'crash').length; ship.events.length = 0; } return n; };
  assert.equal(crashesAt(10), 0);
  assert.equal(crashesAt(0), 1);
  assert.equal(crashesAt(4), 1);
  assert.equal(crashesAt(-5), 1);
});

/** Drive one craft at a fence at s = 60 on flat road; returns its events and how far under the road it sank. */
function meetFence({ vs = 30, boost = 0, isPlayer = true, hop = false, speedMul = 1, types = straights(4), from = 40, to = 90 } = {}) {
  const T = withFence(types, 60), ship = new Ship('t', { isPlayer }), events = [];
  ship.reset(from, 0); ship.vs = vs; ship.boostEnv = boost;
  let sank = 0;
  for (let i = 0; i < 1200 && ship.s < to; i++) {
    ship.step(1 / 60, { ...cruise(), speedMul, hop: hop && ship.s > 50 }, T);
    if (!ship.events.some((e) => e.type === 'respawn')) sank = Math.max(sank, T.height(at(T, ship.s), ship.x) + HOVER - ship.y);
    events.push(...ship.events.splice(0).map((e) => e.type));
    if (events.includes('respawn')) break;
  }
  return { events, sank, T };
}

test('with a boost you smash through a fence; without one you crash; a hop clears it and the hole behind it', () => {
  const smashed = meetFence({ boost: 1 }), hit = meetFence(), hopped = meetFence({ hop: true });
  assert.ok(smashed.events.includes('smash') && !smashed.events.includes('crash'));
  assert.ok(hit.events.includes('crash') && !hit.events.includes('smash'));
  assert.ok(!hopped.events.includes('smash') && !hopped.events.includes('crash') && hopped.sank < 0.01);
});

test('a gauntlet block breaks the same way, for a rival too', () => {
  for (const isPlayer of [true, false]) for (const boost of [0, 1]) {
    const T = new Track(pieces('straight', 'gauntlet', ...straights(2))), ship = new Ship('t', { isPlayer });
    ship.reset(38, -4); ship.vs = 30; ship.boostEnv = boost;
    const seen = [];
    while (ship.s < 52) { ship.x = -4; ship.vx = 0; ship.step(1 / 60, cruise(), T); seen.push(...ship.events.splice(0).map((e) => e.type)); }
    assert.deepEqual(seen.filter((t) => t === 'crash' || t === 'smash'), [boost ? 'smash' : 'crash']);
  }
});

test('the hole is real: you dip crossing it, fall if you are crawling, and rivals are spared', () => {
  const crossed = meetFence({ boost: 1 }), crawled = meetFence({ vs: 5, speedMul: 0.2, from: 57 }), rival = meetFence({ isPlayer: false });
  assert.ok(crossed.sank > 0.05 && crossed.sank < 1, `sank ${crossed.sank}`);
  assert.ok(!crossed.events.includes('respawn'));
  assert.ok(!meetFence().events.includes('respawn'), 'crashing into the fence is punishment enough');
  assert.ok(crawled.events.includes('respawn'));
  assert.ok(rival.sank < 0.01);
});

test('the hole is as wide as the fence, starts just past it, and is only where the road is', () => {
  const { T } = meetFence();
  assert.deepEqual(T.gaps, [{ from: 60 + FENCE_GAP.from, to: 60 + FENCE_GAP.to, left: -BASE_HALF_WIDTH, right: BASE_HALF_WIDTH }]);
  const bank = withFence([...straights(2), 'sweepL', ...straights(2)], 140);
  assert.ok(bank.inGap(145, 0) && !bank.inGap(145, 10), 'the bank is whole');
});

// ---------------------------------------------------------------- flying into a loop
/** Fly in over the start of a loop from `height` up, climbing at `vy`; returns the world path round it. */
function flyIn(type, { height, vy = 0, vs = 32 }) {
  const T = new Track(pieces(...straights(2), type, ...straights(3))), ship = new Ship('t', { isPlayer: true });
  const [a, b] = T.pieceRange(2), path = [];
  ship.reset(a - 3, 0); ship.step(1e-6, cruise(), T);
  ship.vs = vs; ship.vy = vy; ship.y += height; ship.grounded = false; ship.airTime = 0.5;
  let down = null, landed = 0, crashed = 0;
  while (ship.s < b - 2) {
    ship.step(1 / 60, { ...cruise(), speedMul: 1.25 }, T);
    path.push({ ...T.worldPos(ship.s, ship.x, ship.y), pitch: ship.pitch });
    if (down === null && ship.grounded) down = ship.s - a;
    for (const e of ship.events.splice(0)) { landed += e.type === 'land'; crashed += e.type === 'crash'; }
  }
  return { path, down, landed, crashed, len: b - a };
}

test('a craft that flies into a loop comes down onto it along a smooth path, never snapped to the road', () => {
  for (const type of ['loopR', 'corkR', 'corkTurnL']) for (const entry of [{ height: 1.5, vy: 3 }, { height: 6 }, { height: 6, vy: -12 }, { height: 14, vy: 6 }]) {
    const { path, down, landed, crashed, len } = flyIn(type, entry), name = `${type} from ${JSON.stringify(entry)}`;
    for (let i = 1; i < path.length; i++) {
      const step = Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y, path[i].z - path[i - 1].z);
      assert.ok(step < 2.2, `${name}: moved ${step.toFixed(2)} in one frame`);
    }
    assert.ok(down !== null && down <= len * 0.25 + 3, `${name}: down after ${down}`);
    assert.equal(landed, 1, name);
    assert.equal(crashed, 0, name);
  }
});

test('the craft\'s nose settles onto the loop too, and a spin finished on the way in still counts', () => {
  const { path } = flyIn('loopR', { height: 8, vy: -10 });
  for (let i = 1; i < path.length; i++) {
    const turn = Math.abs(Math.atan2(Math.sin(path[i].pitch - path[i - 1].pitch), Math.cos(path[i].pitch - path[i - 1].pitch)));
    assert.ok(turn < 0.2, `turned ${turn.toFixed(2)} in one frame`);
  }
  const T = new Track(pieces(...straights(2), 'corkR', ...straights(3))), ship = new Ship('t', { isPlayer: true });
  ship.reset(79, 0); ship.step(1e-6, cruise(), T);
  ship.vs = 30; ship.y += 6; ship.grounded = false; ship.airTime = 0.6; ship.spin = 6;
  const seen = [];
  while (ship.s < 120) { ship.step(1 / 60, cruise(), T); seen.push(...ship.events.splice(0).map((e) => e.type)); }
  assert.ok(seen.includes('trick') && ship.spin === 0);
});

// ---------------------------------------------------------------- placed pints
test('a pint placed on a piece charges the weapon and has no vocal cue', () => {
  const T = new Track([piece('straight'), piece('straight', { items: 'pint' }), piece('straight')]);
  const pint = T.pickups.find((q) => q.kind === 'pint');
  assert.ok(pint && !pint.cue);
  const { ship } = runShip(T, (s) => ({ ...cruise(), steer: Math.max(-1, Math.min(1, pint.x - s.x)) }));
  assert.ok(ship.got.has(pint.id) && ship.charge >= 1);
});
