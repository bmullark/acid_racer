import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room, validCourse } from '../server/room.js';
import { PAD_HALF_WIDTH } from '../src/sim/constants.js';
import { GRID_SLOTS, COUNTDOWN_MS, FINISH_GRACE_MS, MAX_PLAYERS, MAX_SPECTATORS, cleanState } from '../src/net/protocol.js';

function makeRoom() {
  const log = [];
  const room = new Room('ABCDE', { send: (id, message) => log.push({ to: id, ...message }) });
  const sent = (type, to) => log.filter((m) => m.t === type && (!to || m.to === to));
  return { room, log, sent };
}
const course = { songId: 'oro-mo-bhadin' };
const state = (s, x = 0) => ({ s, x, y: 1, vs: 20, vx: 0, vy: 0, pitch: 0, heading: 0, roll: 0, spin: 0, boost: 0, drift: 0 });

/** A room with a host and a guest, both ready. */
function lobby() {
  const ctx = makeRoom();
  ctx.room.join('host', { name: 'Robin', character: 'viper' }, course);
  ctx.room.join('guest', { name: 'Sam', character: 'paddy' });
  ctx.room.setReady('host', true); ctx.room.setReady('guest', true);
  return ctx;
}
/** ... started and racing. */
function racing(t0 = 1000) {
  const ctx = lobby();
  ctx.room.start('host', t0);
  ctx.room.tick(t0 + COUNTDOWN_MS);
  return { ...ctx, t0, go: t0 + COUNTDOWN_MS };
}

test('the first player to join is the host and sets the track; players are listed to everyone', () => {
  const { room, sent } = makeRoom();
  room.join('a', { name: 'Robin', character: 'viper' }, course);
  room.join('b', { name: 'Sam', character: 'nobody' });
  assert.equal(room.hostId, 'a');
  assert.deepEqual(room.course, course);
  const last = sent('room', 'a').pop();
  assert.equal(last.players.length, 2);
  assert.equal(last.players[1].character, 'paddy', 'an unknown racer falls back to the first');
  assert.equal(sent('room', 'b').pop().you, 'b');
});

test('names are cleaned, and a full room refuses more players', () => {
  const { room } = makeRoom();
  room.join('a', { name: '<img src=x>Robin the very long named racer', character: 'viper' }, course);
  assert.ok(![...room.players.values()][0].name.includes('<'));
  assert.ok([...room.players.values()][0].name.length <= 18);
  for (let i = 1; i < MAX_PLAYERS; i++) assert.ok(room.join(`p${i}`, { name: 'x' }).ok);
  assert.equal(room.join('late', { name: 'x' }).ok, false);
});

test('only the host starts, and only with two ready players and a track', () => {
  const { room } = makeRoom();
  room.join('host', { name: 'A' }, course);
  assert.match(room.start('host', 0).error, /two racers/);
  room.join('guest', { name: 'B' });
  assert.match(room.start('host', 0).error, /everyone to load/);
  room.setReady('host', true); room.setReady('guest', true);
  assert.match(room.start('guest', 0).error, /only the host/);
  assert.ok(room.start('host', 0).ok);
  assert.equal(room.phase, 'countdown');
});

test('start gives everyone the same start instant and a grid slot', () => {
  const { room, sent } = lobby();
  room.start('host', 5000);
  const a = sent('start', 'host')[0], b = sent('start', 'guest')[0];
  assert.equal(a.startAt, 5000 + COUNTDOWN_MS);
  assert.equal(a.startAt, b.startAt);
  assert.notDeepEqual(a.slots.host, a.slots.guest);
});

test('the countdown turns into a race at the start instant', () => {
  const { room } = lobby();
  room.start('host', 0);
  room.tick(COUNTDOWN_MS - 1);
  assert.equal(room.phase, 'countdown');
  room.tick(COUNTDOWN_MS);
  assert.equal(room.phase, 'racing');
});

test('changing the track un-readies everyone; only the host can, and only a valid course', () => {
  const { room } = lobby();
  room.setCourse('guest', { songId: 'mumbro-top' });
  assert.deepEqual(room.course, course);
  room.setCourse('host', { songId: '../etc/passwd' });
  assert.deepEqual(room.course, course);
  room.setCourse('host', { songId: 'mumbro-top' });
  assert.equal(room.course.songId, 'mumbro-top');
  assert.ok([...room.players.values()].every((p) => !p.ready));
  assert.ok(validCourse({ race: 'AQAAAw' }) && !validCourse({ race: '<script>' }) && !validCourse(null) && !validCourse({}));
});

test('ship states are relayed in snapshots, clamped, and rate-limited', () => {
  const { room, go } = racing();
  assert.ok(room.state('host', state(10), go + 100));
  assert.equal(room.state('host', state(11), go + 110), false, 'too soon after the last one');
  assert.ok(room.state('guest', { ...state(12), x: 9999, boost: 99 }, go + 120));
  const snap = Object.fromEntries(room.snapshot().map((p) => [p.id, p]));
  assert.equal(snap.guest.x, 60, 'clamped');
  assert.equal(snap.guest.boost, 2);
  assert.equal(snap.host.s, 10);
  assert.equal(cleanState({ x: 1 }), null, 'a state needs s and x');
  assert.equal(cleanState('hello'), null);
});

test('a ship that teleports is ignored, a fast boost is not', () => {
  const { room, go } = racing();
  assert.ok(room.state('host', state(100), go));
  assert.equal(room.state('host', state(900), go + 100), false, 'jumped 800 units in 0.1 s');
  assert.ok(room.state('host', state(104), go + 200), 'a normal 40 units/s is fine');
  assert.equal(room.snapshot().find((p) => p.id === 'host').s, 104);
});

test('a shot is relayed to everyone else with the shooter\'s position, with a cooldown', () => {
  const { room, sent, go } = racing();
  room.state('host', state(200, 1.5), go);
  room.fire('host', 'slick', go + 100);
  const shot = sent('fire', 'guest').pop();
  assert.deepEqual([shot.from, shot.weapon, shot.s, shot.x], ['host', 'slick', 200, 1.5]);
  assert.equal(sent('fire', 'host').length, 0, 'not echoed to the shooter');
  room.fire('host', 'slick', go + 200);
  assert.equal(sent('fire', 'guest').length, 1, 'too soon');
  room.fire('host', 'not-a-weapon', go + 900);
  assert.equal(sent('fire', 'guest').pop().weapon, 'exhaust');
});

test('an orb shot is relayed like a weapon', () => {
  const { room, sent, go } = racing();
  room.state('host', state(200, -2), go);
  room.fire('host', 'bolt', go + 100);
  const shot = sent('fire', 'guest').pop();
  assert.deepEqual([shot.weapon, shot.s, shot.x], ['bolt', 200, -2]);
});

test('finish times are collected; the race ends when everyone is in, ranked by time', () => {
  const { room, sent, go } = racing();
  room.state('host', state(500), go); room.state('guest', state(480), go);
  room.finish('guest', 190000, go + 1);
  assert.equal(room.phase, 'racing');
  room.finish('host', 185000, go + 2);
  assert.equal(room.phase, 'done');
  const results = sent('results', 'host')[0];
  assert.deepEqual(results.order.map((o) => [o.id, o.ms]), [['host', 185000], ['guest', 190000]]);
});

test('implausible finish times are refused; a double finish counts once', () => {
  const { room, go } = racing();
  room.finish('host', 3000, go);
  assert.equal(room.players.get('host').finished, false, 'faster than anyone could');
  room.finish('host', 'soon', go);
  room.finish('host', 120000, go);
  room.finish('host', 100000, go);
  assert.equal(room.players.get('host').ms, 120000);
});

test('stragglers are ranked by progress once the grace period after the first finish runs out', () => {
  const { room, sent, go } = racing();
  room.state('host', state(900), go); room.state('guest', state(700), go);
  room.finish('host', 120000, go + 10);
  room.tick(go + 10 + FINISH_GRACE_MS - 1);
  assert.equal(room.phase, 'racing');
  room.tick(go + 10 + FINISH_GRACE_MS + 1);
  assert.equal(room.phase, 'done');
  assert.deepEqual(sent('results', 'guest')[0].order.map((o) => o.id), ['host', 'guest']);
  assert.equal(sent('results', 'guest')[0].order[1].ms, null, 'a DNF has no time');
});

test('when the host leaves the next player hosts; leaving mid-race can end it; a rematch resets the room', () => {
  const { room, go } = racing();
  room.finish('host', 120000, go);
  room.leave('guest', go + 5);
  assert.equal(room.phase, 'done', 'the only one left had finished');
  room.rematch('host');
  assert.equal(room.phase, 'lobby');
  assert.equal(room.players.get('host').finished, false);
  const r2 = lobby();
  r2.room.leave('host', 0);
  assert.equal(r2.room.hostId, 'guest');
});

test('someone joining mid-race is a spectator: gets the start message, never gates the race, becomes a racer at the rematch', () => {
  const { room, sent } = racing();
  assert.equal(room.join('fan', { name: 'Watcher', character: 'viper' }).ok, true);
  const roomMsg = sent('room', 'fan').pop();
  assert.equal(roomMsg.players.find((p) => p.id === 'fan').spectator, true);
  const start = sent('start', 'fan');
  assert.equal(start.length, 1, 'the spectator is told when the race started');
  assert.ok(!('fan' in start[0].slots), 'and has no grid slot');

  room.state('fan', state(10), room.go + 100);
  room.fire('fan', 'oil', room.go + 100);
  room.finish('fan', 60000, room.go + 100);
  assert.equal(room.racers.length, 2, 'a spectator cannot act as a racer');

  room.finish('host', 60000, room.go + 61000);
  room.finish('guest', 61000, room.go + 62000);
  assert.equal(room.phase, 'done', 'the race ends when the racers finish, not the watcher');
  assert.deepEqual(sent('results').pop().order.map((o) => o.id).sort(), ['guest', 'host']);

  room.rematch('host');
  assert.equal(room.phase, 'lobby');
  assert.equal(room.players.get('fan').spectator, false);
});

test('spectators are capped separately from racers, and do not count towards starting', () => {
  const { room } = racing();
  for (let i = 0; i < MAX_SPECTATORS; i++) assert.equal(room.join(`s${i}`, { name: 'x' }).ok, true);
  assert.equal(room.join('one-too-many', { name: 'x' }).ok, false);
  assert.equal(room.setReady('s0', true), undefined);
  assert.equal(room.players.get('s0').ready, false);
});

test('when the host leaves, a racer hosts rather than a spectator', () => {
  const { room } = racing();
  room.join('fan', { name: 'Watcher' });
  room.leave('host', room.go + 10);
  assert.equal(room.hostId, 'guest');
});

test('every starting slot is inside a boost pad\'s reach, so no racer starts without boost', () => {
  for (const [, x] of GRID_SLOTS) assert.ok(Math.abs(x) <= PAD_HALF_WIDTH, `slot x=${x} is outside the pad`);
});
