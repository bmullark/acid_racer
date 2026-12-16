import { Track } from '../src/sim/track.js';
import { Ship, AIDriver } from '../src/sim/ship.js';
import { PIECES } from '../src/sim/pieces.js';
import assert from 'node:assert/strict';

const layout = ['straight','booster','left45','left45','straight','hillup','jump','straight','right90','gauntlet','wallride','hilldown','right45','right45','jump','short','booster']
  .map((type) => ({ type }));
const T = new Track(layout);
assert.equal(T.length, layout.reduce((a, p) => a + PIECES[p.type].len, 0));

// surface continuity: heights between neighbouring solid samples never jump
for (let i = 0; i < T.n - 1; i++) {
  if (T.solid[i] && T.solid[i + 1]) assert.ok(Math.abs(T.py[i + 1] - T.py[i]) < 1.2, 'step at ' + i);
}
// jump pieces net out to ~0 rise
const j = layout.findIndex((p) => p.type === 'jump');
const [a, b] = T.pieceRange(j);
assert.ok(Math.abs(T.sample(b - 0.01).y - T.sample(a).y) < 0.2, 'jump net rise');

function run(label, drive, bpm = 120) {
  const ship = new Ship(label, { isPlayer: true });
  ship.reset(4, 0);
  const ts = bpm / 120, dt = 1 / 60;
  let t = 0, crashes = 0, boosts = 0, lands = 0, respawns = 0;
  const log = [];
  while (!ship.finished && t < 400) {
    const inp = drive(ship, t);
    ship.step(dt * ts, inp, T);
    for (const e of ship.events) { if (e.type === 'crash') crashes++; if (e.type === 'boost') boosts++; if (e.type === 'land') lands++; if (e.type === 'respawn') respawns++; }
    ship.events.length = 0;
    t += dt;
  }
  console.log(label.padEnd(10), 'bpm', bpm, 'finished', ship.finished, 'time', t.toFixed(1), 'crashes', crashes, 'respawns', respawns, 'boosts', boosts, 'landings', lands);
  return { ship, t, crashes, respawns, boosts, lands };
}

// simple driver: stay centred, avoid obstacles by lane
const driver = new AIDriver(new Ship('ai', { skill: 1 }), () => 0.5);
const aiLike = (bpm) => (ship) => { driver.ship = ship; return driver.control(T, ship.s, 1 / 60, 0); };

for (const bpm of [90, 120, 160]) {
  const r = run('ai-driver', aiLike(bpm), bpm);
  assert.ok(r.ship.finished, 'finished at ' + bpm);
  assert.equal(r.respawns, 0, 'no falls at ' + bpm);
  assert.ok(r.lands >= 2, 'jump landings at ' + bpm);
  assert.ok(r.boosts >= 2, 'pads at ' + bpm);
}

// a stationary-steering player at x=0 must clear the jumps at cruise speed
const r = run('straight', () => ({ steer: 0, speedMul: 1, trick: false }));
assert.ok(r.ship.finished);
assert.equal(r.respawns, 0);

// braking hard before a jump should drop you in the gap (respawn)
const jumpStart = T.pieceStart[6];
const rb = run('brake', (s) => ({ steer: 0, speedMul: s.s > jumpStart - 60 && s.s < jumpStart + 10 ? 0.4 : 1, trick: false }));
console.log('brake respawns', rb.respawns);

// trick landing gives boost
{
  const sh = new Ship('t', { isPlayer: true }); sh.reset(4, 0);
  let tricks = 0, crashes = 0, t = 0;
  while (!sh.finished && t < 200) {
    sh.step(1 / 60, { steer: 0, speedMul: 1, trick: !sh.grounded && sh.airTime < 0.5 }, T);
    for (const e of sh.events) { if (e.type === 'trick') tricks++; if (e.type === 'crash') crashes++; }
    sh.events.length = 0; t += 1 / 60;
  }
  console.log('trick test: tricks', tricks, 'crashes', crashes);
  assert.ok(tricks >= 1 && crashes === 0);
}
console.log('ok');
