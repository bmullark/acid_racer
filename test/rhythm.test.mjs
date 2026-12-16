import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RhythmSpawner, chooseRoles, LOOKAHEAD_BEATS } from '../src/sim/rhythm.js';
import { Track } from '../src/sim/track.js';
import { Ship } from '../src/sim/ship.js';
import { pieces, cruise } from './helpers.mjs';

// events are ticks of 0.25 beat: snare every 2 beats (ticks 4, 12, 20 ...), hats every 8th, a melody
const tick = 0.25;
const range = (n, step, from = 0) => Array.from({ length: n }, (_, i) => from + i * step);
const events = {
  tick,
  kick: range(64, 4), snare: range(64, 8, 4), hat: range(200, 2), perc: [], bass: range(32, 8).map((t, i) => [t, 40 + (i % 3)]),
  synth: range(64, 4).map((t, i) => [t, 60 + (i % 12)]), vocal: [],
};
const track = new Track(pieces(...Array(60).fill('straight')));
const playerAt = (s, vs) => { const p = new Ship('p', { isPlayer: true }); p.reset(s, 0); p.vs = vs; return p; };

test('a song with a snare backbone taps on the snare; without one it falls back to the kick', () => {
  assert.deepEqual(chooseRoles({ snare: range(150, 1), kick: [], hat: range(150, 1) }), { tap: 'snare', post: 'hat' });
  assert.deepEqual(chooseRoles({ snare: range(7, 1), kick: [], hat: [], perc: [] }), { tap: 'kick', post: 'perc' });
});

test('taps are at least two beats apart and alternate lanes', () => {
  const sp = new RhythmSpawner({ ...events, snare: range(150, 8, 4), hat: [], synth: [], bass: [], kick: [] });      // 100+ snare hits: the snare is the backbone
  const taps = sp.list.filter((e) => e.kind === 'tap');
  assert.ok(taps.length > 10);
  taps.forEach((t, i) => { if (i) { assert.ok(t.beat - taps[i - 1].beat >= 2 - 1e-6); assert.notEqual(Math.sign(t.x), Math.sign(taps[i - 1].x)); } });
});

test('things appear ahead of the player and reach the player exactly on their beat, at any speed', () => {
  for (const vs of [12, 20, 34]) {
    const sp = new RhythmSpawner(events);
    const player = playerAt(40, vs);
    const out = sp.update(0, player, track);
    assert.ok(out.length > 0);
    for (const e of out) {
      assert.ok(e.beat <= LOOKAHEAD_BEATS + 1e-6);
      const seconds = (e.s - player.s) / Math.max(vs, 12);            // time for the player to reach it at this speed
      assert.ok(Math.abs(seconds - e.beat * 0.5) < 1e-6, `${e.kind} at beat ${e.beat}, speed ${vs}`);
    }
  }
});

test('each event spawns once, and spawning follows the song forward', () => {
  const sp = new RhythmSpawner(events);
  const seen = new Set();
  for (let beat = 0; beat < 40; beat += 0.5) {
    for (const e of sp.update(beat, playerAt(40 + beat * 10, 20), track)) {
      const key = `${e.kind}@${e.beat}`;
      assert.ok(!seen.has(key), `duplicate ${key}`);
      seen.add(key);
    }
  }
  assert.ok(seen.size > 50);
});

test('notes follow the melody pitch and never sit on another orb', () => {
  const sp = new RhythmSpawner(events);
  const notes = sp.list.filter((e) => e.kind === 'note'), orbs = sp.list.filter((e) => ['tap', 'hat', 'sub'].includes(e.kind));
  assert.ok(notes.length > 10);
  for (const n of notes) assert.ok(orbs.every((t) => Math.abs(t.beat - n.beat) >= 0.5), `note at ${n.beat}`);
  const low = notes.filter((n) => n.pitch <= 62), high = notes.filter((n) => n.pitch >= 68);
  const mean = (l) => l.reduce((a, n) => a + n.x, 0) / l.length;
  assert.ok(mean(high) > mean(low), 'higher notes sit further right');
  notes.forEach((n, i) => { if (i) assert.ok(Math.abs(n.x - notes[i - 1].x) <= 4 + 1e-6); });
});

test('nothing spawns on a jump gap or a loop', () => {
  const t = new Track(pieces('straight', 'jump', 'loopR', 'straight', 'straight', 'straight', 'straight'));
  const sp = new RhythmSpawner(events);
  const out = sp.update(0, playerAt(2, 20), t);
  for (const e of out) { const S = t.sample(e.s, t.makeSample()); assert.ok(S.solid && !S.loop && !S.ramp); }
});

test('the spawner restarts when the song loops, and is inert without events', () => {
  const sp = new RhythmSpawner(events);
  sp.update(30, playerAt(300, 20), track);
  const again = sp.update(0, playerAt(40, 20), track);
  assert.ok(again.length > 0, 'spawns the start of the song again');
  assert.deepEqual(new RhythmSpawner(null).update(0, playerAt(40, 20), track), []);
});

test('taps and notes are boosts for the player only, and addPickup keeps the track sorted', () => {
  const t = new Track(pieces(...Array(10).fill('straight')));
  const tap = t.addPickup({ kind: 'tap', s: 100, x: 0, h: 0.4, playerOnly: true });
  t.addPickup({ kind: 'note', s: 60, x: 0, h: 2.2, playerOnly: true });
  assert.deepEqual(t.pickups.map((q) => q.s), [...t.pickups.map((q) => q.s)].sort((a, b) => a - b));
  assert.equal(new Set(t.pickups.map((q) => q.id)).size, t.pickups.length);
  const rival = new Ship('r'); rival.reset(98, 0); rival.vs = 20;
  const me = new Ship('me', { isPlayer: true }); me.reset(98, 0); me.vs = 20;
  for (let i = 0; i < 20; i++) { rival.step(1 / 60, cruise(), t); me.step(1 / 60, cruise(), t); }
  assert.ok(me.got.has(tap.id) && me.boostEnv > 0.2, 'player collects it');
  assert.ok(!rival.got.has(tap.id), 'rival does not');
});

// ---------------------------------------------------------------- one orb per element (guitar-hero style)
const band = {
  tick, kick: range(256, 4), snare: range(256, 8, 4), perc: [], vocal: [],
  hat: range(550, 2, 2),                                               // hats on every 8th: ticks 2, 4, 6 ... (beats 0.5, 1, 1.5 ...)
  bass: range(60, 16).map((t) => [t, 36]), synth: range(200, 4).map((t, i) => [t, 60 + (i % 12)]),
};

test('hat orbs sit on the off-beat, weave left-right, and are spaced a beat apart', () => {
  const sp = new RhythmSpawner(band);
  const hats = sp.list.filter((e) => e.kind === 'hat');
  assert.ok(hats.length > 30);
  hats.forEach((h, i) => {
    assert.ok(Math.abs((h.beat % 1) - 0.5) < 0.13, `off-beat at ${h.beat}`);
    if (i) { assert.ok(h.beat - hats[i - 1].beat >= 1 - 1e-6); assert.equal(Math.sign(h.x), -Math.sign(hats[i - 1].x), 'weaves'); }
  });
});

test('bass orbs are big, central and at least four beats apart; they never sit on a tap or hat', () => {
  const sp = new RhythmSpawner(band);
  const subs = sp.list.filter((e) => e.kind === 'sub');
  assert.ok(subs.length > 5);
  subs.forEach((b, i) => { assert.equal(b.x, 0); if (i) assert.ok(b.beat - subs[i - 1].beat >= 4 - 1e-6); });
  const others = sp.list.filter((e) => e.kind === 'tap' || e.kind === 'hat');
  for (const b of subs) assert.ok(others.every((o) => Math.abs(o.beat - b.beat) >= 0.5), `sub at ${b.beat}`);
});

test('now and then a snare hit is a hurdle instead of a tap, never in the opening bars', () => {
  const sp = new RhythmSpawner(band);
  const bars = sp.list.filter((e) => e.kind === 'hurdle');
  assert.ok(bars.length >= 2);
  assert.ok(bars.every((h) => h.beat >= 40));
  const taps = sp.list.filter((e) => e.kind === 'tap');
  for (const h of bars) assert.ok(taps.every((t) => t.beat !== h.beat), 'the tap it replaced is gone');
});

test('a slalom phrase puts a cone in the lane opposite each hat orb', () => {
  const sp = new RhythmSpawner(band);
  const cones = sp.list.filter((e) => e.kind === 'cone');
  assert.ok(cones.length > 8);
  for (const c of cones) {
    const orb = sp.list.find((e) => e.kind === 'hat' && e.beat === c.beat);
    assert.ok(orb, 'a cone always pairs with an orb');
    assert.equal(Math.sign(c.x), -Math.sign(orb.x));
    assert.ok(Math.abs(c.x) > 2, 'clear of the safe lane');
  }
});

test('with no hats the percussion stands in for them, and a song with no bass has no bass orbs', () => {
  const sp = new RhythmSpawner({ ...band, hat: [], perc: range(550, 2, 2), bass: [] });
  assert.ok(sp.list.some((e) => e.kind === 'hat'));
  assert.ok(!sp.list.some((e) => e.kind === 'sub'));
});
