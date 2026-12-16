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

// ---- bobsleigh corners: only the OUTSIDE of a turn has a wall
{
  const C = new Track([{ type: 'straight' }, { type: 'left90' }, { type: 'right90' }, { type: 'straight' }]);
  const mid = (pi) => { const [a, b] = C.pieceRange(pi); return C.sample((a + b) / 2, C.makeSample()); };
  const l = mid(1), r = mid(2);
  assert.ok(l.pipeR > 0.6 && l.pipeL < 0.05, 'left turn: wall on the right (outside)');
  assert.ok(r.pipeL > 0.6 && r.pipeR < 0.05, 'right turn: wall on the left (outside)');
  assert.ok(C.pickups.some((q) => q.kind === 'wallpad'), 'wall pads on corners');
  console.log('corner walls ok, pads', C.pickups.length);
}

// ---- hop: a tap clears a gauntlet box and gives air
{
  const H = new Track([{ type: 'straight' }, { type: 'gauntlet' }, { type: 'straight' }, { type: 'straight' }]);
  const sh = new Ship('h', { isPlayer: true }); sh.reset(4, 0); sh.vs = 20;
  let crashed = 0, hops = 0, t = 0;
  const ob = H.obstacles[0];
  while (sh.s < ob.s + 12 && t < 60) {
    sh.x = ob.x;                                   // drive straight at the box
    const hop = Math.abs(sh.s - (ob.s - 16)) < 0.4 && sh.grounded;
    sh.step(1 / 60, { steer: 0, speedMul: 1, trick: false, hop }, H);
    for (const e of sh.events) { if (e.type === 'crash') crashed++; if (e.type === 'hop') hops++; }
    sh.events.length = 0; t += 1 / 60;
  }
  assert.equal(hops, 1, 'hop fired');
  assert.equal(crashed, 0, 'hop clears the obstacle');
  const sh2 = new Ship('n', { isPlayer: true }); sh2.reset(4, 0); sh2.vs = 20; let c2 = 0; t = 0;
  while (sh2.s < ob.s + 12 && t < 60) { sh2.x = ob.x; sh2.step(1 / 60, { steer: 0, speedMul: 1, trick: false }, H); for (const e of sh2.events) if (e.type === 'crash') c2++; sh2.events.length = 0; t += 1 / 60; }
  assert.ok(c2 >= 1, 'no hop = crash');
  console.log('hop ok');
}

// ---- braking into a jump no longer sends you into the gap forever (ramp launch assist)
{
  const J = new Track([{ type: 'straight' }, { type: 'straight' }, { type: 'jump' }, { type: 'straight' }, { type: 'straight' }]);
  const sh = new Ship('b', { isPlayer: true }); sh.reset(4, 0); let resp = 0, t = 0;
  while (!sh.finished && t < 100) { sh.step(1 / 60, { steer: 0, speedMul: 0.4, trick: false }, J); for (const e of sh.events) if (e.type === 'respawn') resp++; sh.events.length = 0; t += 1 / 60; }
  assert.ok(sh.finished && resp === 0, 'slow ship still makes the jump (respawns ' + resp + ')');
  console.log('jump assist ok');
}

// ---- pints come from song cues and boost the player only
{
  const cues = [{ beat: 20, kind: 'drink' }, { beat: 30, kind: 'drink' }, { beat: 33, kind: 'moderation' }];
  const L = new Track(Array.from({ length: 12 }, () => ({ type: 'straight' })), { cues });
  const pints = L.pickups.filter((q) => q.kind === 'pint');
  assert.equal(pints.length, 2);
  assert.ok(Math.abs(pints[0].s - (2 + 200)) < 1e-6, 'pint placed at beat * 10 units');
  const p = new Ship('p', { isPlayer: true }); p.reset(8, 0);
  const ai = new Ship('a', {}); ai.reset(8, pints[0].x);
  let got = 0, aiGot = 0, t = 0, maxBoost = 0;
  while (p.s < 320 && t < 60) {
    p.x = pints[0].x; ai.x = pints[0].x;
    p.step(1 / 60, { steer: 0, speedMul: 1, trick: false }, L); ai.step(1 / 60, { steer: 0, speedMul: 1, trick: false }, L);
    for (const e of p.events) if (e.type === 'pickup' && e.kind === 'pint') got++;
    for (const e of ai.events) if (e.type === 'pickup' && e.kind === 'pint') aiGot++;
    maxBoost = Math.max(maxBoost, p.boostEnv);
    p.events.length = 0; ai.events.length = 0; t += 1 / 60;
  }
  assert.ok(got >= 1, 'player collects the pint'); assert.equal(aiGot, 0, 'AI ignores pints'); assert.ok(maxBoost >= 0.99, 'pint boost');
  console.log('pints ok');
}
console.log('ok');
