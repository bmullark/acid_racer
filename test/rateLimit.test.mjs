import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import WebSocket from 'ws';
import { createApi } from '../server/api.js';
import { MemoryStore } from '../server/store.js';
import { RateLimiter, RATE_LIMITS, MAX_SOCKETS_PER_ADDRESS } from '../server/rateLimit.js';
import { addressKey } from '../server/client.js';
import { createHttpHandler } from '../server/httpHandler.js';
import { attachRooms } from '../server/wsServer.mjs';

const listen = async (server) => { await new Promise((r) => server.listen(0, '127.0.0.1', r)); return server.address().port; };

test('an allowance runs out, is kept per key, and comes back when its window ends', () => {
  let t = 0;
  const limits = new RateLimiter({ now: () => t, rules: { go: { max: 2, per: 100 } } });
  assert.deepEqual([1, 2, 3].map(() => limits.take('go', 'a')), [true, true, false]);
  assert.equal(limits.take('go', 'b'), true);
  t = 100;
  limits.prune();
  assert.equal(limits.windows.size, 0, 'finished windows are forgotten');
  assert.equal(limits.take('go', 'a'), true);
  for (let i = 0; i < 5; i++) assert.equal(limits.take('go', null), true, 'an unknown address is not limited');
});

test('addresses: loopback is unknown, IPv4 in IPv6 clothing is IPv4, and an IPv6 /64 is one address', () => {
  for (const ip of [undefined, '', '127.0.0.1', '::1', '::ffff:127.0.0.1']) assert.equal(addressKey(ip), null);
  assert.equal(addressKey('::ffff:203.0.113.9'), '203.0.113.9');
  assert.equal(addressKey('2001:db8:1:2:aaaa::1'), addressKey('2001:0DB8:1:2::ff'));
  assert.notEqual(addressKey('2001:db8:1:2::1'), addressKey('2001:db8:1:3::1'));
  assert.equal(addressKey('2001:db8::1'), '2001:db8:0:0');
});

test('sign-ups are limited per address', async () => {
  const api = createApi(new MemoryStore(), { now: () => 1000 });
  const signUp = (ip) => api(new Request('http://x/api/auth/register', { method: 'POST', body: JSON.stringify({ name: 'x', password: 'too short a name' }) }), { ip });
  for (let i = 0; i < RATE_LIMITS.register.max; i++) assert.equal((await signUp('203.0.113.9')).status, 400);
  assert.equal((await signUp('203.0.113.9')).status, 429);
  assert.equal((await signUp('198.51.100.7')).status, 400);
});

test('malformed requests and hang-ups are refused without taking the server down', async () => {
  const server = http.createServer(createHttpHandler(createApi(new MemoryStore())));
  const port = await listen(server);
  const rejections = [];
  const onRejection = (e) => rejections.push(e);
  process.on('unhandledRejection', onRejection);
  const raw = (text, hangUp = false) => new Promise((resolve) => {
    let got = '';
    const socket = net.connect(port, '127.0.0.1', () => { socket.write(text); if (hangUp) setTimeout(() => socket.destroy(), 50); });
    socket.on('data', (d) => { got += d; socket.destroy(); });
    socket.on('error', () => {});
    socket.on('close', () => resolve(Number(got.split(' ')[1]) || null));
  });
  try {
    assert.equal(await raw('TRACE /api/stats HTTP/1.1\r\nHost: x\r\n\r\n'), 405);
    assert.equal(await raw('GET http://elsewhere/ HTTP/1.1\r\nHost: x\r\n\r\n'), 400);
    await raw('POST /api/presence HTTP/1.1\r\nHost: x\r\nContent-Length: 500\r\n\r\nabc', true);
    assert.equal(await raw(`POST /api/presence HTTP/1.1\r\nHost: x\r\nContent-Length: 70000\r\n\r\n${'a'.repeat(70000)}`), 413);
    await new Promise((r) => setTimeout(r, 50));
    assert.deepEqual(rejections, []);
    assert.equal((await fetch(`http://127.0.0.1:${port}/api/tracks`)).status, 200, 'still answering');
  } finally { process.off('unhandledRejection', onRejection); server.closeAllConnections(); server.close(); }
});

test('one address can only open so many sockets and lobbies; another is unaffected', async () => {
  const server = http.createServer();
  const rules = { ...RATE_LIMITS, openRoom: { max: 1, per: 60_000 } };
  const rooms = attachRooms(server, { limits: new RateLimiter({ rules }) });
  const port = await listen(server);
  const open = (ip) => new Promise((resolve) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { headers: { 'x-forwarded-for': ip } });
    ws.on('open', () => resolve(ws));
    ws.on('error', (e) => resolve(e.message));
  });
  const create = (ws) => new Promise((resolve) => { ws.once('message', (d) => resolve(JSON.parse(d))); ws.send(JSON.stringify({ t: 'create', name: 'x', course: { songId: 'a' } })); });
  const mine = [];
  try {
    for (let i = 0; i < MAX_SOCKETS_PER_ADDRESS; i++) mine.push(await open('203.0.113.9'));
    assert.match(await open('203.0.113.9'), /429/);
    const other = await open('198.51.100.7');
    assert.equal((await create(mine[0])).t, 'room');
    assert.match((await create(mine[1])).message, /too many lobbies/);
    assert.equal((await create(other)).t, 'room');
    mine[2].close();
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(typeof await open('203.0.113.9'), 'object', 'a closed socket frees its place');
  } finally { rooms.close(); server.close(); }
});
