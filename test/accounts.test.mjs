import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApi } from '../server/api.js';
import { MemoryStore } from '../server/store.js';
import { SqliteStore } from '../server/sqliteStore.js';
import { SESSION_HEADER, ACCOUNT_LIMITS } from '../server/accounts.js';
import { RATE_LIMITS } from '../server/rateLimit.js';
import { hashPassword, verifyPassword } from '../server/passwords.js';
import { encodeRace } from '../src/share/trackCodec.js';

const STORES = { memory: () => new MemoryStore(), sqlite: () => new SqliteStore(':memory:') };
let makeStore = STORES.memory;
const setup = () => {
  const clock = { t: 1000 };
  const store = makeStore();
  const api = createApi(store, { now: () => clock.t });
  const call = (path, { method = 'GET', body, token, ip } = {}) =>
    api(new Request('http://x/api' + path, { method, body: body && JSON.stringify(body), headers: token ? { [SESSION_HEADER]: token } : {} }), { ip });
  return { call, clock, store };
};
const signUp = async (call, name, password = 'correct horse') => (await call('/auth/register', { method: 'POST', body: { name, password } })).json();
/** An admin is made on the server (the admin command), then signs in again to get a session. */
const signUpAdmin = async (call, store, name) => {
  await signUp(call, name);
  await store.setAdmin(name.toLowerCase(), true);
  return (await call('/auth/login', { method: 'POST', body: { name, password: 'correct horse' } })).json();
};
const course = (songId, n = 12) => encodeRace({ name: 'EDITED', songId, theme: { preset: 'ice', custom: {} }, pieces: Array.from({ length: n }, () => ({ type: 'straight', zone: 'none', items: 'none' })) });

const both = (name, fn) => { for (const [kind, make] of Object.entries(STORES)) test(`${name} [${kind}]`, async () => { makeStore = make; await fn(); }); };

test('passwords are salted PBKDF2 hashes that verify only the right password', async () => {
  const a = await hashPassword('hunter22', 1000), b = await hashPassword('hunter22', 1000);
  assert.notEqual(a, b, 'a fresh salt each time');
  assert.ok(!a.includes('hunter22'));
  assert.equal(await verifyPassword('hunter22', a), true);
  assert.equal(await verifyPassword('hunter23', a), false);
  assert.equal(await verifyPassword('hunter22', 'garbage'), false);
});

both('register, then who-am-I, log out and log back in', async () => {
  const { call, store } = setup();
  const reg = await signUp(call, 'Racer One');
  assert.deepEqual(reg.user, { name: 'Racer One', admin: false });
  assert.match(reg.token, /^[0-9a-f]{64}$/);
  assert.equal(await store.getSession(reg.token), null, 'sessions are stored by a hash of the token, not the token');
  assert.ok(!(await store.getUser('racer one')).hash.includes('correct horse'));

  assert.deepEqual((await (await call('/auth/me', { token: reg.token })).json()).user, { name: 'Racer One', admin: false });
  assert.equal((await call('/auth/me')).status, 401);

  await call('/auth/logout', { method: 'POST', token: reg.token });
  assert.equal((await call('/auth/me', { token: reg.token })).status, 401, 'the token is dead after logout');

  const bad = await call('/auth/login', { method: 'POST', body: { name: 'racer one', password: 'wrong password' } });
  assert.equal(bad.status, 401);
  const good = await call('/auth/login', { method: 'POST', body: { name: 'RACER ONE', password: 'correct horse' } });
  assert.equal(good.status, 200, 'names are case-insensitive');
});

both('names are unique and passwords have a minimum length', async () => {
  const { call } = setup();
  await signUp(call, 'Maggie');
  assert.equal((await call('/auth/register', { method: 'POST', body: { name: 'MAGGIE', password: 'another one' } })).status, 409);
  assert.equal((await call('/auth/register', { method: 'POST', body: { name: 'Shorty', password: 'short' } })).status, 400);
  assert.equal((await call('/auth/register', { method: 'POST', body: { name: '<>', password: 'long enough' } })).status, 400);
});

both('repeated wrong passwords lock the name for a minute', async () => {
  const { call, clock } = setup();
  await signUp(call, 'Locked Out');
  const attempt = (password) => call('/auth/login', { method: 'POST', body: { name: 'Locked Out', password } });
  for (let i = 0; i < RATE_LIMITS.wrongPassword.max; i++) assert.equal((await attempt('wrong wrong')).status, 401);
  assert.equal((await attempt('correct horse')).status, 429, 'even the right password waits');
  clock.t += RATE_LIMITS.wrongPassword.per + 1;
  assert.equal((await attempt('correct horse')).status, 200);
});

both('a stranger guessing at your password locks out themselves, not you', async () => {
  const { call } = setup();
  await signUp(call, 'Owner');
  const attempt = (password, ip) => call('/auth/login', { method: 'POST', ip, body: { name: 'Owner', password } });
  for (let i = 0; i < RATE_LIMITS.wrongPassword.max; i++) assert.equal((await attempt('wrong wrong', '203.0.113.9')).status, 401);
  assert.equal((await attempt('correct horse', '203.0.113.9')).status, 429);
  assert.equal((await attempt('correct horse', '198.51.100.7')).status, 200);
});

both('sessions expire', async () => {
  const { call, clock } = setup();
  const { token } = await signUp(call, 'Short Stay');
  clock.t += (ACCOUNT_LIMITS.sessionDays + 1) * 86_400_000;
  assert.equal((await call('/auth/me', { token })).status, 401);
});

both('admin is a flag set on the server, never through the API, and applies at once', async () => {
  const { call, store } = setup();
  const reg = await signUp(call, 'robin');
  assert.equal(reg.user.admin, false);
  await store.setAdmin('robin', true);
  assert.equal((await (await call('/auth/me', { token: reg.token })).json()).user.admin, true, 'the same session, no new login');
  const other = await (await call('/auth/register', { method: 'POST', body: { name: 'Mallory', password: 'sneaky pass', admin: true } })).json();
  assert.equal(other.user.admin, false);
  await store.setAdmin('robin', false);
  assert.equal((await (await call('/auth/me', { token: reg.token })).json()).user.admin, false);
});

both('only an admin can change a default track; everyone sees the change', async () => {
  const { call, store } = setup();
  const admin = await signUpAdmin(call, store, 'Robin');
  const player = await signUp(call, 'Player');
  const code = course('oro-mo-bhadin');

  assert.equal((await call('/tracks/oro-mo-bhadin', { method: 'PUT', body: { code } })).status, 401);
  assert.equal((await call('/tracks/oro-mo-bhadin', { method: 'PUT', body: { code }, token: player.token })).status, 403);
  assert.deepEqual(await (await call('/tracks')).json(), {});

  assert.equal((await call('/tracks/oro-mo-bhadin', { method: 'PUT', body: { code }, token: admin.token })).status, 200);
  const list = await (await call('/tracks')).json();
  assert.equal(list['oro-mo-bhadin'].code, code);
  assert.equal(list['oro-mo-bhadin'].by, 'Robin');

  assert.equal((await call('/tracks/oro-mo-bhadin', { method: 'DELETE', token: player.token })).status, 403);
  assert.equal((await call('/tracks/oro-mo-bhadin', { method: 'DELETE', token: admin.token })).status, 200);
  assert.deepEqual(await (await call('/tracks')).json(), {}, 'back to the shipped layout');
});

both('a default track must be a valid track for that same song', async () => {
  const { call, store } = setup();
  const { token } = await signUpAdmin(call, store, 'Robin');
  const put = (songId, code) => call(`/tracks/${songId}`, { method: 'PUT', body: { code }, token });
  assert.equal((await put('oro-mo-bhadin', course('mumbro-top'))).status, 400, 'another song');
  assert.equal((await put('oro-mo-bhadin', 'not a code')).status, 400);
  assert.equal((await put('Bad Id!', course('Bad Id!'))).status, 400);
  assert.equal((await put('oro-mo-bhadin', course('oro-mo-bhadin', 300))).status, 200, 'a library-length track fits the limits');
});
