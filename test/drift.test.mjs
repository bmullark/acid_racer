import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ship } from '../src/sim/ship.js';
import { Track } from '../src/sim/track.js';
import { DRIFT_TIERS, DRIFT_BOOSTS, tierFor } from '../src/sim/drift.js';
import { PUMP_WAVELENGTH, PUMP_DEPTH, pumpZone, pumpSlope, pump } from '../src/sim/pump.js';
import { sprayStrength } from '../src/race/driftSpray.js';
import { stickInput, STICK_RADIUS } from '../src/ui/touchStick.js';
import { statsFor } from '../src/sim/characters.js';
import { pieces } from './helpers.mjs';

const straight = () => new Track(pieces(...Array(40).fill('straight')));
const shipAt = (s = 10, character = 'gerry') => { const sh = new Ship('t', { isPlayer: true, character }); sh.reset(s, 0); return sh; };
const run = (ship, T, seconds, input) => {
  const events = [];
  for (let i = 0; i < 60 * seconds; i++) { ship.step(1 / 60, typeof input === 'function' ? input(ship, i / 60) : input, T); events.push(...ship.events); ship.events.length = 0; }
  return events;
};
const cruise = { steer: 0, speedMul: 1, trick: false, hop: false, drift: false };
const warm = (ship, T) => run(ship, T, 2.5, cruise);

// ---------------------------------------------------------------- the nose turns
test('the craft points into a turn: heading swings away from the track direction while steering', () => {
  const T = straight(), ship = shipAt();
  warm(ship, T);
  assert.ok(Math.abs(ship.slip) < 0.02, 'straight ahead: nose along the road');
  run(ship, T, 0.5, { ...cruise, steer: 1 });
  assert.ok(ship.slip < -0.1, `steering right turns the nose right (slip ${ship.slip.toFixed(2)})`);
  run(ship, T, 1, { ...cruise, steer: -1 });
  assert.ok(ship.slip > 0.05, 'and left the other way');
  assert.ok(Math.abs(ship.heading - T.sample(ship.s).yaw) > 0.05);
});

// ---------------------------------------------------------------- drift
test('holding drift while steering starts a slide that charges through the tiers', () => {
  const T = straight(), ship = shipAt();
  warm(ship, T);
  const events = run(ship, T, 3, { ...cruise, steer: 1, drift: true });
  assert.equal(events.filter((e) => e.type === 'driftStart').length, 1);
  assert.deepEqual(events.filter((e) => e.type === 'driftTier').map((e) => e.tier), [1, 2, 3]);
  assert.ok(ship.drift.on && ship.drift.tier === 3 && ship.drift.dir === 1);
});

test('releasing a drift boosts by the tier reached; releasing too early gives nothing', () => {
  const T = straight();
  const boostAfter = (holdSeconds) => {
    const ship = shipAt(); warm(ship, T);
    run(ship, T, holdSeconds, { ...cruise, steer: 1, drift: true });
    ship.boostEnv = 0;
    const events = run(ship, T, 0.1, { ...cruise, steer: 1, drift: false });
    return { events, boost: ship.boostEnv };
  };
  const early = boostAfter(0.3), mid = boostAfter(0.7), long = boostAfter(3);       // steering into the slide charges at 1.5x
  assert.equal(early.events.filter((e) => e.type === 'driftBoost').length, 0);
  assert.equal(mid.events.find((e) => e.type === 'driftBoost').tier, 1);
  assert.equal(long.events.find((e) => e.type === 'driftBoost').tier, 3);
  assert.ok(long.boost > mid.boost && mid.boost > 0.3 && early.boost < 0.05);
  assert.ok(DRIFT_BOOSTS[2] > DRIFT_BOOSTS[0]);
});

test('a drift needs speed and steering; it cannot start from a standstill or without turning', () => {
  const T = straight();
  const slow = shipAt(); slow.vs = 3;
  assert.equal(run(slow, T, 0.3, { ...cruise, steer: 1, drift: true, speedMul: 0 }).filter((e) => e.type === 'driftStart').length, 0);
  const straightLine = shipAt(); warm(straightLine, T);
  assert.equal(run(straightLine, T, 0.5, { ...cruise, drift: true }).filter((e) => e.type === 'driftStart').length, 0);
});

test('a drift starts from a light lean of the thumb, and from a turn let go of a moment before', () => {
  const T = straight();
  const started = (events) => events.some((e) => e.type === 'driftStart');
  const light = shipAt(); warm(light, T);
  assert.ok(started(run(light, T, 0.1, { ...cruise, steer: stickInput(STICK_RADIUS * 0.25, 0).steer, drift: true })));
  const late = (gap) => { const s = shipAt(); warm(s, T); run(s, T, 0.2, { ...cruise, steer: -1 }); run(s, T, gap, cruise); return [run(s, T, 0.1, { ...cruise, drift: true }), s]; };
  const [soon, ship] = late(0.15);
  assert.ok(started(soon) && ship.drift.dir === -1);
  assert.ok(!started(late(0.6)[0]));
});

test('steering hard the other way for long enough switches the slide over; a tap only corrects it', () => {
  const T = straight(), ship = shipAt();
  warm(ship, T);
  run(ship, T, 0.6, { ...cruise, steer: 1, drift: true });
  run(ship, T, 0.2, { ...cruise, steer: -1, drift: true });
  run(ship, T, 0.1, { ...cruise, steer: 0, drift: true });
  assert.equal(ship.drift.dir, 1);
  const events = run(ship, T, 0.6, { ...cruise, steer: -1, drift: true });
  assert.equal(ship.drift.dir, -1);
  assert.ok(events.some((e) => e.type === 'driftBoost'), 'and pays out the first one');
});

test('the spray grows with the slide and its charge, and stops off the ground', () => {
  const ship = shipAt();
  ship.vs = 25; ship.vx = 3;
  assert.equal(sprayStrength(ship), 0);
  ship.drift.on = true;
  const gentle = sprayStrength(ship);
  ship.vx = 10;
  const hard = sprayStrength(ship);
  ship.drift.tier = 3;
  assert.ok(gentle > 0 && hard > gentle && sprayStrength(ship) > hard);
  ship.grounded = false;
  assert.equal(sprayStrength(ship), 0);
});

test('steering into the slide charges faster than fighting it, and a crash cancels the drift without a boost', () => {
  const T = straight();
  const charge = (steer) => { const ship = shipAt(); warm(ship, T); ship.drift.on = true; ship.drift.dir = 1; run(ship, T, 1, { ...cruise, steer, drift: true }); return ship.drift.charge; };
  assert.ok(charge(1) > charge(0) && charge(0) > charge(-1));
  const ship = shipAt(); warm(ship, T);
  run(ship, T, 2, { ...cruise, steer: 1, drift: true });
  ship.boostEnv = 0;
  ship.crash(0.5, ship.events, 'obstacle');
  assert.equal(ship.drift.on, false);
  assert.equal(ship.boostEnv, 0);
});

test('the slide carries the craft sideways further than ordinary steering, and its nose points further into the turn', () => {
  const T = straight();
  const lateral = (drift) => { const s = shipAt(); warm(s, T); run(s, T, 1.2, { ...cruise, steer: 1, drift }); return s; };
  const slide = lateral(true), grip = lateral(false);
  assert.ok(slide.slip < grip.slip - 0.1, `nose ${slide.slip.toFixed(2)} vs ${grip.slip.toFixed(2)}`);
});

test('drift charge rate follows the racer: Viper charges faster than Keane', () => {
  assert.ok(statsFor('viper').drift > statsFor('keane').drift);
  const T = straight();
  const tierAfter = (c) => { const s = shipAt(10, c); warm(s, T); run(s, T, 1.3, { ...cruise, steer: 1, drift: true }); return s.drift.charge; };
  assert.ok(tierAfter('viper') > tierAfter('keane'));
  assert.equal(tierFor(0), 0);
  assert.equal(tierFor(DRIFT_TIERS[1]), 2);
});

// ---------------------------------------------------------------- pump track
test('a pump piece is rolling ground that returns to level, with crests on the beat', () => {
  const T = new Track(pieces('straight', 'pump', 'straight'));
  const [a, b] = T.pieceRange(1);
  const heights = []; for (let s = a; s <= b; s += 1) heights.push(T.sample(s, T.makeSample()).y);
  assert.ok(Math.abs(heights[heights.length - 1] - heights[0]) < 0.3, 'net level');
  assert.ok(Math.max(...heights) - Math.min(...heights) > PUMP_DEPTH * 0.7, 'real whoops');
  const crest = T.sample(a + PUMP_WAVELENGTH, T.makeSample()), trough = T.sample(a + PUMP_WAVELENGTH * 1.5, T.makeSample());
  assert.equal(crest.pump, 1);
  assert.equal(trough.pump, 2);
  assert.equal(T.sample(a - 3, T.makeSample()).pump, 0);
  assert.ok(Math.abs(pumpSlope(0)) < 1e-9 && pumpZone(0) === 1 && pumpZone(PUMP_WAVELENGTH / 2) === 2);
});

test('pumping on the crests builds speed; pumping at the wrong moment scrubs it', () => {
  const T = new Track(pieces('straight', 'pump', 'pump', 'pump', 'straight', 'straight'));
  const [a] = T.pieceRange(1);
  const play = (good) => {
    const ship = shipAt(a - 12); warm(ship, new Track(pieces(...Array(8).fill('straight'))));
    ship.s = a - 12; ship.vs = 20; ship.y = T.height(T.sample(ship.s), 0) + 1.2; ship._snap = false;
    let pumps = 0, goods = 0;
    for (let i = 0; i < 60 * 9 && ship.s < a + 150; i++) {
      const S = T.sample(ship.s, T.makeSample());
      const press = S.pump === (good ? 1 : 2) && ship.hopCool <= 0 && ship.grounded && (good ? ((ship.s - a) % PUMP_WAVELENGTH < 1.5) : ((ship.s - a) % PUMP_WAVELENGTH > 8 && (ship.s - a) % PUMP_WAVELENGTH < 11));
      ship.step(1 / 60, { ...cruise, hop: press }, T);
      for (const e of ship.events) if (e.type === 'pump') { pumps++; if (e.good) goods++; }
      ship.events.length = 0;
    }
    return { ship, pumps, goods };
  };
  const g = play(true), bad = play(false);
  assert.ok(g.goods >= 3, `good pumps ${g.goods}`);
  assert.ok(g.ship.s > bad.ship.s, `${g.ship.s} vs ${bad.ship.s}`);
  assert.ok(bad.pumps >= 3 && bad.goods === 0);
});

test('the pump streak grows the boost, and ends when you miss', () => {
  const ship = shipAt();
  const press = (zone) => { ship.boostEnv = 0; ship.vs = 20; ship.events.length = 0; pump(ship, { pump: zone }); return ship.boostEnv; };
  const first = press(1), second = press(1), third = press(1);
  assert.ok(second > first && third > second, `${first} ${second} ${third}`);
  assert.equal(ship.pumpStreak, 3);
  press(2);
  assert.equal(ship.pumpStreak, 0);
  assert.ok(ship.vs < 20, 'a miss scrubs speed');
  assert.ok(press(1) === first, 'and the streak starts again');
  const gerry = shipAt(10, 'gerry'), paddy = shipAt(10, 'paddy');
  for (const s of [gerry, paddy]) { s.boostEnv = 0; pump(s, { pump: 1 }); }
  assert.ok(gerry.boostEnv > paddy.boostEnv, 'pump skill differs by racer');
});
