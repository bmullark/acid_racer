import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import WebSocket from 'ws';
import { attachRooms } from '../server/wsServer.mjs';
import { MemoryStore } from '../server/store.js';

/** A real server on an ephemeral port and tiny clients that record what they receive. */
async function setup(options) {
  const server = http.createServer();
  const rooms = attachRooms(server, options);
  await new Promise((resolve) => server.listen(0, resolve));
  const url = `ws://127.0.0.1:${server.address().port}/ws`;
  const clients = [];
  const connect = async () => {
    const ws = new WebSocket(url);
    const client = { ws, got: [], send: (m) => ws.send(JSON.stringify(m)), find: (t) => client.got.filter((m) => m.t === t) };
    ws.on('message', (d) => client.got.push(JSON.parse(d.toString())));
    await new Promise((resolve) => ws.on('open', resolve));
    clients.push(client);
    return client;
  };
  const until = async (fn, ms = 3000) => { const end = Date.now() + ms; while (Date.now() < end) { const v = fn(); if (v) return v; await new Promise((r) => setTimeout(r, 10)); } throw new Error('timed out'); };
  const close = () => { for (const c of clients) c.ws.terminate(); rooms.close(); server.close(); };
  return { connect, until, close, rooms };
}

test('two clients create and join a room, start a race, see each other, and finish', async () => {
  const net = await setup();
  try {
    const a = await net.connect(), b = await net.connect();
    a.send({ t: 'create', name: 'Robin', character: 'viper', course: { songId: 'mumbro-top' } });
    const roomMsg = await net.until(() => a.find('room')[0]);
    assert.match(roomMsg.code, /^[A-HJ-NP-Z2-9]{5}$/);
    assert.equal(roomMsg.hostId, roomMsg.you);

    b.send({ t: 'join', room: roomMsg.code.toLowerCase(), name: 'Sam', character: 'paddy' });
    await net.until(() => b.find('room').pop()?.players.length === 2);
    assert.deepEqual(b.find('room')[0].course, { songId: 'mumbro-top' });

    a.send({ t: 'ready', ready: true }); b.send({ t: 'ready', ready: true });
    await net.until(() => a.find('room').pop()?.players.every((p) => p.ready));
    a.send({ t: 'start' });
    const start = await net.until(() => b.find('start')[0]);
    assert.ok(start.startAt > Date.now() - 100);
    await net.until(() => b.find('room').pop()?.phase === 'racing', 7000);

    a.send({ t: 'state', s: 12, x: 1, y: 1, vs: 20, vx: 0, vy: 0 });
    const snap = await net.until(() => b.find('snap').pop()?.players.find((p) => p.s === 12));
    assert.equal(snap.id, roomMsg.you);

    a.send({ t: 'fire', weapon: 'exhaust' });
    assert.equal((await net.until(() => b.find('fire')[0])).from, roomMsg.you);

    a.send({ t: 'finish', ms: 200000 }); b.send({ t: 'finish', ms: 205000 });
    const results = await net.until(() => a.find('results')[0]);
    assert.equal(results.order.length, 2);
    assert.equal(results.order[0].ms, 200000);
  } finally { net.close(); }
});

test('bad input gets an error, not a crash: unknown room, bad track, junk messages, double create', async () => {
  const net = await setup();
  try {
    const a = await net.connect();
    a.send({ t: 'join', room: 'NOPE1', name: 'x' });
    assert.match((await net.until(() => a.find('error')[0])).message, /no such room/);
    a.send({ t: 'create', name: 'x', course: { songId: '../../etc' } });
    await net.until(() => a.find('error').length >= 2);
    a.ws.send('not json'); a.ws.send(JSON.stringify([1, 2])); a.ws.send(JSON.stringify({ nothing: true }));
    a.send({ t: 'create', name: 'x', course: { songId: 'ok-song' } });
    await net.until(() => a.find('room')[0]);
    a.send({ t: 'create', name: 'x', course: { songId: 'ok-song' } });
    assert.match((await net.until(() => a.find('error').length >= 3 && a.find('error')[2])).message, /already in a room/);
    a.send({ t: 'ping', c: 7 });
    assert.equal((await net.until(() => a.find('pong')[0])).c, 7);
  } finally { net.close(); }
});

test('a room closes when its last player leaves, and the host passes on when they disconnect', async () => {
  const net = await setup();
  try {
    const a = await net.connect(), b = await net.connect();
    a.send({ t: 'create', name: 'A', course: { songId: 'x' } });
    const code = (await net.until(() => a.find('room')[0])).code;
    b.send({ t: 'join', room: code, name: 'B' });
    await net.until(() => b.find('room').pop()?.players.length === 2);
    a.ws.close();
    const after = await net.until(() => { const r = b.find('room').pop(); return r && r.players.length === 1 && r; });
    assert.equal(after.hostId, after.you, 'B hosts now');
    b.ws.close();
    await net.until(() => net.rooms.rooms.size === 0);
  } finally { net.close(); }
});

test('chat travels over the real socket to both players', async () => {
  const net = await setup();
  try {
    const a = await net.connect(), b = await net.connect();
    a.send({ t: 'create', name: 'Robin', character: 'viper', course: { songId: 'mumbro-top' } });
    const code = (await net.until(() => a.find('room')[0])).code;
    b.send({ t: 'join', room: code, name: 'Sam', character: 'paddy' });
    await net.until(() => b.find('room')[0]);
    a.send({ t: 'chat', text: 'hello Sam' });
    const heard = await net.until(() => b.find('chat')[0]);
    assert.equal(heard.messages[0].text, 'hello Sam');
    assert.equal(heard.messages[0].name, 'Robin');
    await net.until(() => a.find('chat')[0]);
  } finally { net.close(); }
});

test('strangers who ask for a quick match land in the same public lobby; a later one with no common track gets a lobby of their own', async () => {
  const net = await setup();
  try {
    const a = await net.connect(), b = await net.connect(), c = await net.connect();
    a.send({ t: 'quick', name: 'A', character: 'viper', songs: ['one', 'two'] });
    const first = await net.until(() => a.find('room')[0]);
    assert.equal(first.public, true);
    b.send({ t: 'quick', name: 'B', character: 'paddy', songs: ['one', 'two'] });
    await net.until(() => b.find('room').pop()?.players.length === 2);
    assert.equal(b.find('room').pop().code, first.code);
    c.send({ t: 'quick', name: 'C', character: 'paddy', songs: ['other'] });
    const third = await net.until(() => c.find('room')[0]);
    assert.notEqual(third.code, first.code);
    assert.deepEqual(third.course, { songId: 'other' });
    a.send({ t: 'chat', text: 'hi' });
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(b.find('chat').length, 0, 'no chat in a public lobby');
    c.send({ t: 'leave' });
  } finally { net.close(); }
});

test('an invite link works after everyone has left, and after the server restarts', async () => {
  const store = new MemoryStore();
  let net = await setup({ store });
  let code;
  try {
    const a = await net.connect();
    a.send({ t: 'create', name: 'Robin', course: { songId: 'mumbro-top' } });
    code = (await net.until(() => a.find('room')[0])).code;
    a.send({ t: 'leave' });
    await net.until(() => net.rooms.rooms.size === 0);
    const b = await net.connect(), c = await net.connect();
    b.send({ t: 'join', room: code, name: 'Sam' }); c.send({ t: 'join', room: code, name: 'Kim' });      // both at once: one room, not two
    const seen = await net.until(() => { const r = c.find('room').pop(); return r?.players.length === 2 && r; });
    assert.equal(seen.code, code);
    assert.deepEqual(seen.course, { songId: 'mumbro-top' });
    assert.deepEqual(seen.players.map((p) => p.name).sort(), ['Kim', 'Sam']);
    assert.equal(net.rooms.rooms.size, 1);
  } finally { net.close(); }
  net = await setup({ store });
  try {
    const d = await net.connect();
    d.send({ t: 'join', room: code, name: 'Later' });
    const room = await net.until(() => d.find('room')[0]);
    assert.equal(room.code, code);
    assert.equal(room.hostId, room.you);
  } finally { net.close(); }
});

test('two creates at once open one room; a player whose connection dies silently is dropped', async () => {
  const net = await setup({ heartbeatMs: 60 });
  try {
    const a = await net.connect(), b = await net.connect();
    a.send({ t: 'create', name: 'A', course: { songId: 'x' } }); a.send({ t: 'create', name: 'A', course: { songId: 'x' } });
    const { code } = await net.until(() => a.find('room')[0]);
    b.send({ t: 'join', room: code, name: 'B' });
    await net.until(() => b.find('room').pop()?.players.length === 2);
    assert.equal(net.rooms.rooms.size, 1);
    a.ws.pong = () => {}; a.ws._autoPong = false;                      // a phone gone to sleep: the socket stays open and says nothing
    const left = await net.until(() => { const r = b.find('room').pop(); return r.players.length === 1 && r; });
    assert.equal(left.hostId, left.you, 'the friend hosts now');
  } finally { net.close(); }
});
