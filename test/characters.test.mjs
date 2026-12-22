import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTER_IDS, statsFor, orbPower, statBars } from '../src/sim/characters.js';
import { Ship } from '../src/sim/ship.js';
import { Track } from '../src/sim/track.js';
import { resolveLanding } from '../src/sim/tricks.js';
import { League, POINTS } from '../src/race/league.js';
import { encodeChallenge, decodeChallenge, joinCodeFromHash } from '../src/share/challenge.js';
import { pieces, cruise } from './helpers.mjs';

const straight = () => new Track(pieces(...Array(30).fill('straight')));
const shipOf = (character) => { const s = new Ship(character, { isPlayer: true, character }); s.reset(4, 0); return s; };
const drive = (ship, track, seconds, input = cruise()) => { for (let i = 0; i < 60 * seconds; i++) { ship.step(1 / 60, input, track); ship.events.length = 0; } };

// ---------------------------------------------------------------- characters
test('the five racers exist with distinct stats and the ids saved in challenge links', () => {
  assert.deepEqual(CHARACTER_IDS, ['paddy', 'viper', 'gerry', 'keane', 'pat']);
  const signatures = CHARACTER_IDS.map((id) => JSON.stringify(statsFor(id)));
  assert.equal(new Set(signatures).size, 5);
  for (const id of CHARACTER_IDS) { const bars = Object.values(statBars(id)); assert.ok(bars.every((b) => b > 0 && b <= 1)); }
});

test('a faster, quicker-accelerating racer covers more ground than a slow one', () => {
  const T = straight();
  const viper = shipOf('viper'), paddy = shipOf('paddy');
  drive(viper, T, 8); drive(paddy, T, 8);
  assert.ok(viper.s > paddy.s + 8, `${viper.s} vs ${paddy.s}`);
});

test('handling changes how hard the steering bites', () => {
  const T = straight();
  const viper = shipOf('viper'), keane = shipOf('keane');
  for (const s of [viper, keane]) { drive(s, T, 2); drive(s, T, 0.6, { steer: 1, speedMul: 1, trick: false }); }
  assert.ok(viper.x > keane.x, `${viper.x} vs ${keane.x}`);
});

test('each character gets a different boost from the same orb, by their affinity', () => {
  const orbBoost = (character, kind) => {
    const T = straight();
    T.addPickup({ kind, s: 30, x: 0, h: kind === 'tap' ? 0.4 : 1.6, playerOnly: true });
    const s = shipOf(character); s.vs = 20; s.s = 27;
    let peak = 0;
    for (let i = 0; i < 40; i++) { s.step(1 / 60, cruise(), T); peak = Math.max(peak, s.boostEnv); s.events.length = 0; }
    return peak;
  };
  assert.ok(orbBoost('viper', 'hat') > orbBoost('paddy', 'hat') * 1.5, 'viper is the hat specialist');
  assert.ok(orbBoost('gerry', 'tap') > orbBoost('keane', 'tap') * 1.3, 'gerry loves the snare');
  assert.equal(orbPower(statsFor('paddy'), 'pint'), 1.8);
  assert.equal(orbPower(statsFor('paddy'), 'unknown-kind'), 1);
});

test('paddy starts with a pint in the tank and a pint charges him twice as fast', () => {
  const T = new Track(pieces(...Array(20).fill('straight')), { cues: [{ beat: 12, kind: 'drink' }] });
  const paddy = shipOf('paddy'), gerry = shipOf('gerry');
  assert.equal(paddy.charge, 1);
  assert.equal(gerry.charge, 0);
  const pint = T.pickups.find((q) => q.kind === 'pint');
  for (const s of [paddy, gerry]) { s.s = pint.s - 3; s.x = pint.x; s.vs = 20; s.y = T.height(T.sample(s.s), s.x) + 1.2; }
  const before = [paddy.charge, gerry.charge];
  drive(paddy, T, 0.5); drive(gerry, T, 0.5);
  assert.equal(paddy.charge - before[0], 2);
  assert.equal(gerry.charge - before[1], 1);
});

test('a bass orb charges the weapon for songs with no pints', () => {
  const T = straight();
  T.addPickup({ kind: 'sub', s: 30, x: 0, h: 1.8, playerOnly: true });
  const s = shipOf('gerry'); s.s = 27; s.vs = 20;
  drive(s, T, 0.6);
  assert.equal(s.charge, 0.5);
});

test('a showoff is rewarded for a spin: the trick score and boost scale with the trick stat', () => {
  const land = (character) => { const s = shipOf(character); s.spin = Math.PI * 4; resolveLanding(s, []); return s; };
  const pat = land('pat'), paddy = land('paddy');
  assert.equal(pat.trickScore, 1800);
  assert.equal(paddy.trickScore, 800);
  assert.ok(pat.boostEnv > paddy.boostEnv);
});

test('a combo of spins in one air keeps the trick boost at full for longer: the more spins, the longer it lasts', () => {
  const T = straight();
  const boostAfter = (spins, seconds) => {
    const s = shipOf('paddy'); s.spin = Math.PI * 2 * spins; resolveLanding(s, []);
    for (let t = 0; t < seconds; t += 1 / 60) { s.step(1 / 60, cruise(), T); s.events.length = 0; }
    return s.boostEnv;
  };
  assert.ok(boostAfter(1, 1) < 0.7, 'one spin decays as before');
  assert.ok(boostAfter(3, 1) > 0.95, 'three spins still at full boost a second later');
  assert.ok(boostAfter(4, 1.6) > boostAfter(3, 1.6) + 0.1, 'a fourth spin holds it longer still');
  const crashed = shipOf('paddy'); crashed.spin = Math.PI * 8; resolveLanding(crashed, []); crashed.crash(0.5, [], 'test');
  crashed.step(1 / 60, cruise(), T);
  assert.ok(crashed.boostEnv < 0.1, 'a crash ends the hold');
});

// ---------------------------------------------------------------- rhythm obstacles only hurt the player
test('rhythm obstacles are for the player: a rival drives straight through', () => {
  const T = straight();
  T.addObstacle({ kind: 'hurdle', s: 40, x: 0, height: 2.2, reach: 30, depth: 1.4, playerOnly: true, dynamic: true });
  const rival = new Ship('r', { character: 'viper' }); rival.reset(30, 0); rival.vs = 20;
  const me = shipOf('viper'); me.s = 30; me.vs = 20;
  let rivalCrash = 0, myCrash = 0;
  for (let i = 0; i < 90; i++) {
    rival.step(1 / 60, cruise(), T); me.step(1 / 60, cruise(), T);
    rivalCrash += rival.events.filter((e) => e.type === 'crash').length; myCrash += me.events.filter((e) => e.type === 'crash').length;
    rival.events.length = 0; me.events.length = 0;
  }
  assert.equal(rivalCrash, 0);
  assert.equal(myCrash, 1);
});

test('a hop clears a hurdle', () => {
  const T = straight();
  T.addObstacle({ kind: 'hurdle', s: 60, x: 0, height: 2.2, reach: 30, depth: 1.4, playerOnly: true, dynamic: true });
  const me = shipOf('gerry'); me.s = 40; me.vs = 20;
  let crashed = 0, hopped = false;
  for (let i = 0; i < 200; i++) {
    const hop = !hopped && me.s > 53; if (hop) hopped = true;
    me.step(1 / 60, { steer: 0, speedMul: 1, trick: false, hop }, T);
    crashed += me.events.filter((e) => e.type === 'crash').length; me.events.length = 0;
  }
  assert.equal(crashed, 0);
});

// ---------------------------------------------------------------- league
test('a league awards points by finishing order, with wins as the tie-break', () => {
  const league = new League(['a', 'b', 'c'], CHARACTER_IDS);
  assert.equal(league.courseId, 'a');
  league.record(['viper', 'gerry', 'paddy', 'keane', 'pat']);
  assert.equal(league.round, 1);
  assert.equal(league.totals.viper, POINTS[0]);
  league.record(['gerry', 'viper', 'paddy', 'keane', 'pat']);
  league.record(['viper', 'gerry', 'pat', 'paddy', 'keane']);
  assert.ok(league.done);
  const table = league.standings();
  assert.equal(table[0].id, 'viper');
  assert.equal(table[0].points, POINTS[0] * 2 + POINTS[1]);
  assert.equal(table[0].wins, 2);
  assert.equal(table.length, 5);
});

// ---------------------------------------------------------------- challenge links
test('a challenge link round-trips a library track, the host and their time', () => {
  const code = encodeChallenge({ songId: 'oro-mo-bhadin', host: 'Robin', character: 'viper', timeMs: 241_530 });
  assert.match(code, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodeChallenge(code), { songId: 'oro-mo-bhadin', race: null, host: 'Robin', character: 'viper', timeMs: 241_530 });
  assert.equal(joinCodeFromHash(`#join=${code}`), code);
});

test('a challenge can carry a builder track by its share code, and names are cleaned', () => {
  const code = encodeChallenge({ race: 'AQAAAw', host: '<script>alert(1)</script>' });
  const c = decodeChallenge(code);
  assert.equal(c.race, 'AQAAAw');
  assert.ok(!c.host.includes('<'));
  assert.ok(c.host.length <= 24);
  assert.equal(c.timeMs, null);
});

test('damaged or empty challenge links are refused', () => {
  assert.throws(() => decodeChallenge('!!!!'));
  assert.throws(() => decodeChallenge(encodeChallenge({ songId: 'x' }).slice(0, 6)));
  assert.throws(() => encodeChallenge({}));
});
