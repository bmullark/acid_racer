import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApi, raceId } from '../server/api.js';
import { MemoryStore } from '../server/store.js';
import { cleanName } from '../server/validate.js';
import { encodeRace } from '../src/share/trackCodec.js';

const race = (name = 'TEST RACE', n = 10) => ({ name, songId: null, theme: { preset: 'ice', custom: {} }, weapon: { id: 'exhaust', cost: 3 }, pieces: Array.from({ length: n }, () => ({ type: 'straight', zone: 'none', items: 'none' })) });
const setup = () => { let t = 1000; const api = createApi(new MemoryStore(), { now: () => (t += 10), publishing: true }); return (path, init) => api(new Request('http://x' + path, init)); };
const post = (body) => ({ method: 'POST', body: JSON.stringify(body) });

test('publishing a race stores it and returns a stable id', async () => {
  const call = setup(), code = encodeRace(race());
  const first = await call('/races', post({ code }));
  assert.equal(first.status, 201);
  const { id } = await first.json();
  assert.equal(id, await raceId(code));
  const again = await call('/races', post({ code }));
  assert.equal(again.status, 200);
  assert.deepEqual(await again.json(), { id, created: false });
});

test('a published race can be fetched, and each fetch counts as a play', async () => {
  const call = setup(), code = encodeRace(race('KERRY ROAD'));
  const { id } = await (await call('/races', post({ code }))).json();
  await call('/races/' + id);
  const body = await (await call('/races/' + id)).json();
  assert.equal(body.name, 'KERRY ROAD');
  assert.equal(body.code, code);
  assert.equal(body.plays, 2);
  assert.equal((await call('/races/nope')).status, 404);
});

test('garbage, empty and oversize races are rejected', async () => {
  const call = setup();
  for (const code of ['', 'AAAA', '!!!!', 'x'.repeat(5000), undefined]) assert.equal((await call('/races', post({ code }))).status, 400);
  assert.equal((await call('/races', post({ code: encodeRace(race('BIG', 500)) }))).status, 400);
  assert.equal((await call('/races', { method: 'POST', body: 'not json' })).status, 400);
});

test('names are cleaned of markup and capped', async () => {
  assert.equal(cleanName('<img src=x onerror=1>HI'), 'img srcx onerror1HI'.slice(0, 24));
  assert.equal(cleanName('a'.repeat(99)).length, 24);
  const call = setup();
  const { id } = await (await call('/races', post({ code: encodeRace(race('<b>BOLD</b>')) }))).json();
  assert.equal((await (await call('/races/' + id)).json()).name, 'bBOLDb');
});

test('browse sorts by newest or most played and never leaks the code', async () => {
  const call = setup();
  const a = await (await call('/races', post({ code: encodeRace(race('A', 5)) }))).json();
  const b = await (await call('/races', post({ code: encodeRace(race('B', 6)) }))).json();
  await call('/races/' + a.id); await call('/races/' + a.id);
  assert.deepEqual((await (await call('/races?sort=new')).json()).map((r) => r.name), ['B', 'A']);
  const top = await (await call('/races?sort=top')).json();
  assert.deepEqual(top.map((r) => r.name), ['A', 'B']);
  assert.equal(top[0].code, undefined);
  void b;
});

test('the leaderboard keeps each name\'s best time, fastest first, and refuses silly times', async () => {
  const call = setup();
  const { id } = await (await call('/races', post({ code: encodeRace(race()) }))).json();
  for (const [name, timeMs] of [['ROBIN', 61000], ['ROBIN', 58000], ['NEON', 59500]]) assert.equal((await call(`/races/${id}/runs`, post({ name, timeMs }))).status, 201);
  assert.equal((await call(`/races/${id}/runs`, post({ name: 'CHEAT', timeMs: 5 }))).status, 400);
  assert.equal((await call(`/races/${id}/runs`, post({ name: 'CHEAT', timeMs: 'fast' }))).status, 400);
  const rows = await (await call(`/races/${id}/leaderboard`)).json();
  assert.deepEqual(rows.map((r) => [r.name, r.timeMs, r.verified]), [['ROBIN', 58000, false], ['NEON', 59500, false]]);
});

test('unknown routes and methods are refused cleanly', async () => {
  const call = setup();
  assert.equal((await call('/nope')).status, 404);
  assert.equal((await call('/races', { method: 'DELETE' })).status, 405);
});

test('publishing is off unless asked for: nothing can be read or written through /races', async () => {
  const store = new MemoryStore(), api = createApi(store);
  const call = (path, init) => api(new Request('http://x/api' + path, init));
  assert.equal((await call('/races', post({ code: encodeRace(race()) }))).status, 404);
  assert.equal((await call('/races')).status, 404);
  assert.deepEqual(await store.listRaces(), []);
});
