import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Lobbies, LOBBY_LIMITS } from '../server/lobbies.js';
import { Room } from '../server/room.js';
import { MemoryStore } from '../server/store.js';
import { SqliteStore } from '../server/sqliteStore.js';

const STORES = { memory: () => new MemoryStore(), sqlite: () => new SqliteStore(':memory:') };
const both = (name, fn) => { for (const [kind, make] of Object.entries(STORES)) test(`${name} [${kind}]`, () => fn(make())); };
const io = { send: () => {} };
const DAY = 86_400_000;

both('an abandoned room opens again under its code, on its last track, with whoever comes first as host', async (store) => {
  const lobbies = new Lobbies(store);
  const room = new Room('ABCDE', io);
  room.join('host', { name: 'Robin' }, { songId: 'mumbro-top' });
  room.setCourse('host', { songId: 'drowsie-maggie' });
  room.chat('host', 'secret plans', 5000);
  room.leave('host');
  await lobbies.remember(room);

  const again = await lobbies.reopen('ABCDE', io);
  assert.deepEqual(again.course, { songId: 'drowsie-maggie' });
  assert.equal(again.phase, 'lobby');
  assert.equal(again.chatLog.length, 0, 'the chat went with the people');
  again.join('friend', { name: 'Sam' });
  assert.equal(again.hostId, 'friend');
  assert.deepEqual(again.course, { songId: 'drowsie-maggie' });
});

both('a league starts over when its room is reopened', async (store) => {
  const lobbies = new Lobbies(store);
  const room = new Room('LEAGU', io);
  room.join('host', { name: 'Robin' }, { songId: 'one' });
  room.startLeague('host', ['one', 'two', 'three']);
  await lobbies.remember(room);
  const again = await lobbies.reopen('LEAGU', io);
  assert.deepEqual(again.league.songs, ['one', 'two', 'three']);
  assert.equal(again.league.summary().round, 0);
  assert.deepEqual(again.course, { songId: 'one' });
});

both('codes we never gave out, public rooms and long-unused rooms are not reopened', async (store) => {
  const clock = { t: 1000 * DAY };
  const lobbies = new Lobbies(store, { now: () => clock.t });
  assert.equal(await lobbies.reopen('NOPE2', io), null);
  const open = new Room('PUBLC', { ...io, isPublic: true, pool: [{ songId: 'a' }] });
  open.join('x', { name: 'X' }, { songId: 'a' });
  await lobbies.remember(open);
  assert.equal(await lobbies.reopen('PUBLC', io), null);

  const make = (code) => { const r = new Room(code, io); r.join('x', { name: 'X' }, { songId: 'a' }); return r; };
  await lobbies.remember(make('AAAAA'));
  clock.t += (LOBBY_LIMITS.keepDays + 1) * DAY;
  await lobbies.remember(make('BBBBB'));
  assert.equal(await lobbies.reopen('AAAAA', io), null, 'a year unused');
  assert.ok(await lobbies.reopen('BBBBB', io));
});

both('only the most recently used lobbies are kept', async (store) => {
  for (let i = 0; i < 5; i++) await store.putLobby({ code: `L${i}`, course: { songId: 'a' }, league: null, usedAt: 100 + i });
  await store.pruneLobbies(0, 2);
  assert.deepEqual(await Promise.all(['L0', 'L2', 'L3', 'L4'].map(async (c) => !!(await store.getLobby(c)))), [false, false, true, true]);
});
