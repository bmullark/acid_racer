import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { coursePool, findPublicRoom } from '../server/matchmaking.js';
import { PUBLIC_START_DELAY_MS, PUBLIC_REMATCH_MS, COUNTDOWN_MS, MAX_PLAYERS } from '../src/net/protocol.js';

const pool = [{ songId: 'a' }, { songId: 'b' }, { songId: 'c' }];

function publicRoom() {
  const log = [];
  const room = new Room('PUBLC', { send: (id, m) => log.push({ to: id, ...m }), isPublic: true, pool, random: () => 0 });
  return { room, log };
}
/** Two racers in a public lobby, both ready. */
function ready2() {
  const ctx = publicRoom();
  ctx.room.join('a', { name: 'A' }, pool[0]);
  ctx.room.join('b', { name: 'B' });
  ctx.room.setReady('a', true); ctx.room.setReady('b', true);
  return ctx;
}

test('a public lobby starts itself a few seconds after two racers are ready, with no host pressing start', () => {
  const { room, log } = ready2();
  room.tick(1000);
  assert.equal(room.phase, 'lobby');
  assert.equal(room.autoStartAt, 1000 + PUBLIC_START_DELAY_MS);
  assert.equal(log.filter((m) => m.t === 'room').pop().startsAt, room.autoStartAt);
  room.tick(1000 + PUBLIC_START_DELAY_MS);
  assert.equal(room.phase, 'countdown');
  assert.equal(log.filter((m) => m.t === 'start').length, 2);
});

test('the start countdown is cancelled when a racer leaves, and the host cannot start or change the track', () => {
  const { room } = ready2();
  room.tick(1000);
  room.leave('b', 2000);
  room.tick(2100);
  assert.equal(room.autoStartAt, 0);
  assert.match(room.start('a', 0).error, /by itself/);
  room.setCourse('a', { songId: 'z' });
  assert.deepEqual(room.course, pool[0]);
});

test('a racer still loading when the countdown ends watches instead of holding the race up', () => {
  const { room } = ready2();
  room.join('slow', { name: 'C' });
  room.tick(1000);
  room.tick(1000 + PUBLIC_START_DELAY_MS);
  assert.equal(room.phase, 'countdown');
  assert.equal(room.players.get('slow').spectator, true);
  assert.equal(room.racers.length, 2);
});

test('after the results a public room goes back to its lobby on a different track', () => {
  const { room } = ready2();
  room.tick(1000); room.tick(1000 + PUBLIC_START_DELAY_MS);
  const go = 1000 + PUBLIC_START_DELAY_MS + COUNTDOWN_MS;
  room.tick(go);
  room.state('a', { s: 10, x: 0 }, go + 100);
  room.endRace();
  assert.equal(room.phase, 'done');
  room.tick(go + 1000);
  assert.equal(room.phase, 'done', 'the results are shown for a while');
  room.tick(go + 1000 + PUBLIC_REMATCH_MS);
  assert.equal(room.phase, 'lobby');
  assert.notEqual(room.course.songId, 'a');
  assert.ok(room.players.get('a').ready === false);
});

test('a public lobby has no chat', () => {
  const { room, log } = publicRoom();
  room.join('a', { name: 'A' }, pool[0]);
  assert.equal(room.chat('a', 'hello', 5000), false);
  assert.equal(log.filter((m) => m.t === 'chat').length, 0);
});

test('coursePool keeps valid, distinct library ids and ignores junk', () => {
  assert.deepEqual(coursePool(['a', 'a', 'B C', 7, 'b']), [{ songId: 'a' }, { songId: 'b' }]);
  assert.deepEqual(coursePool('nope'), []);
});

test('findPublicRoom picks the fullest open public lobby that races a track the player has', () => {
  const mk = (code, songId, n, extra = {}) => {
    const r = new Room(code, { send() {}, isPublic: true, pool });
    r.join('h' + code, { name: 'x' }, { songId });
    for (let i = 1; i < n; i++) r.join(`${code}${i}`, { name: 'x' });
    return Object.assign(r, extra);
  };
  const one = mk('ONE', 'a', 1), three = mk('THREE', 'a', 3), other = mk('OTHER', 'z', 5), full = mk('FULL', 'a', MAX_PLAYERS);
  const racing = mk('RACING', 'a', 4, { phase: 'racing' });
  const privateRoom = new Room('PRIV', { send() {} });
  privateRoom.join('p', { name: 'x' }, { songId: 'a' });
  assert.equal(findPublicRoom([one, three, other, full, racing, privateRoom], coursePool(['a', 'b'])), three);
  assert.equal(findPublicRoom([other], coursePool(['a'])), null);
});
