import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Presence } from '../server/presence.js';
import { PRESENCE_EXPIRE_MS as EXPIRE_MS } from '../src/net/protocol.js';
import { presenceUrl } from '../src/net/serverUrl.js';
import { createApi } from '../server/api.js';

test('presence counts distinct tabs and forgets the silent ones', () => {
  let t = 0;
  const p = new Presence({ now: () => t });
  assert.equal(p.ping('tab-aaaaaaaa'), 1);
  assert.equal(p.ping('tab-bbbbbbbb'), 2);
  assert.equal(p.ping('tab-aaaaaaaa'), 2);
  t = EXPIRE_MS - 1;
  assert.equal(p.ping('tab-aaaaaaaa'), 2);
  t = EXPIRE_MS + 1;
  assert.equal(p.count, 1);                    // b went quiet, a pinged again
  t += EXPIRE_MS + 1;
  assert.equal(p.count, 0);
});

test('presence ignores ids that are not ours', () => {
  const p = new Presence();
  for (const bad of [undefined, 42, '', 'short', 'UPPER-CASE-ID', 'x'.repeat(41), 'has space id']) assert.equal(p.ping(bad), null);
  assert.equal(p.count, 0);
});

test('the API answers a presence ping with the online count', async () => {
  const api = createApi({}, { presence: new Presence() });
  const ping = (id) => api(new Request('http://x/presence', { method: 'POST', body: JSON.stringify({ id }) }));
  assert.deepEqual(await (await ping('tab-11111111')).json(), { online: 1 });
  assert.deepEqual(await (await ping('tab-22222222')).json(), { online: 2 });
  assert.equal((await ping('nope')).status, 400);
  const prefixed = await api(new Request('http://x/api/presence', { method: 'POST', body: JSON.stringify({ id: 'tab-33333333' }) }));
  assert.deepEqual(await prefixed.json(), { online: 3 });
});

test('the presence URL sits beside the room socket', () => {
  assert.equal(presenceUrl('ws://localhost:8787/ws'), 'http://localhost:8787/api/presence');
  assert.equal(presenceUrl('wss://acidracer.ie/ws'), 'https://acidracer.ie/api/presence');
});
