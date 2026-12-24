import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { SqliteStore, migrate } from '../server/sqliteStore.js';
import { openStore, importLegacy } from '../server/openStore.js';
import { runAdminCommand } from '../server/adminCommands.js';
import { createApi } from '../server/api.js';
import { encodeRace } from '../src/share/trackCodec.js';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'acid-db-'));
const user = (name, extra = {}) => ({ key: name.toLowerCase(), name, hash: 'pbkdf2$1$00$00', admin: false, createdAt: 5, ...extra });
const quiet = () => {};

test('the schema migrates once and records its version', () => {
  const db = new Database(':memory:');
  const version = migrate(db);
  assert.equal(db.pragma('user_version', { simple: true }), version);
  assert.equal(migrate(db), version, 'running it again changes nothing');
  assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE name = 'users'").get());
});

test('races, runs and default tracks round-trip through SQLite', async () => {
  const store = new SqliteStore(':memory:');
  const race = { id: 'abc', code: 'CODE', name: 'KERRY', songId: null, theme: 'ice', weapon: 'exhaust', pieces: 10, createdAt: 7, plays: 0 };
  await store.putRace(race);
  await store.putRace({ ...race, plays: 3 });
  assert.deepEqual(await store.getRace('abc'), { ...race, plays: 3 });
  await store.addRun({ raceId: 'abc', name: 'ME', timeMs: 61000, createdAt: 8, verified: false });
  assert.deepEqual(await store.listRuns('abc'), [{ raceId: 'abc', name: 'ME', timeMs: 61000, createdAt: 8, verified: false }]);
  await store.putDefaultTrack({ songId: 'oro-mo-bhadin', code: 'X', by: 'Robin', updatedAt: 9 });
  await store.putDefaultTrack({ songId: 'oro-mo-bhadin', code: 'Y', by: 'Robin', updatedAt: 10 });
  assert.deepEqual(await store.listDefaultTracks(), [{ songId: 'oro-mo-bhadin', code: 'Y', by: 'Robin', updatedAt: 10 }]);
  await store.deleteDefaultTrack('oro-mo-bhadin');
  assert.deepEqual(await store.listDefaultTracks(), []);
});

test('saving a user never changes the admin flag; only setAdmin does', async () => {
  const store = new SqliteStore(':memory:');
  await store.putUser(user('Robin'));
  assert.equal(await store.setAdmin('robin', true), true);
  await store.putUser(user('Robin', { admin: false, hash: 'new' }));
  assert.equal((await store.getUser('robin')).admin, true);
  assert.equal((await store.getUser('robin')).hash, 'new');
  assert.equal(await store.setAdmin('nobody', true), false);
});

test('expired sessions are cleared out', async () => {
  const store = new SqliteStore(':memory:');
  await store.putUser(user('A'));
  await store.putSession({ key: 'old', user: 'a', expires: 100 });
  await store.putSession({ key: 'new', user: 'a', expires: 900 });
  await store.deleteExpiredSessions(500);
  assert.equal(await store.getSession('old'), null);
  assert.ok(await store.getSession('new'));
});

test('the database survives a restart (it is a file in DATA_DIR)', async () => {
  const dir = tmp();
  const first = await openStore({ dir, legacyFile: path.join(dir, 'none.json'), log: quiet });
  await first.store.putUser(user('Kept'));
  first.store.close();
  const second = await openStore({ dir, legacyFile: path.join(dir, 'none.json'), log: quiet });
  assert.equal((await second.store.getUser('kept')).name, 'Kept');
  second.store.close();
});

test('the old JSON file is imported once, then kept as a backup', async () => {
  const dir = tmp();
  const legacyFile = path.join(dir, 'dev-data.json');
  const race = { id: 'r1', code: 'C', name: 'OLD', songId: null, theme: 'ice', weapon: 'exhaust', pieces: 3, createdAt: 1, plays: 4 };
  fs.writeFileSync(legacyFile, JSON.stringify({
    races: { r1: race }, runs: [{ raceId: 'r1', name: 'X', timeMs: 5000, createdAt: 2, verified: false }, { raceId: 'gone', name: 'Y', timeMs: 5000, createdAt: 2 }],
    users: { old: user('Old') }, sessions: { s: { key: 's', user: 'old', expires: 1e15 } }, defaultTracks: { song: { songId: 'song', code: 'Z', by: 'Old', updatedAt: 3 } },
  }));
  const { store, imported } = await openStore({ dir: path.join(dir, 'db'), legacyFile, log: quiet });
  assert.equal(imported, true);
  assert.equal((await store.getRace('r1')).plays, 4);
  assert.equal((await store.listRuns('r1')).length, 1, 'a run for a missing race is dropped');
  assert.equal((await store.getUser('old')).hash, user('Old').hash, 'people keep their passwords');
  assert.ok(await store.getSession('s'), 'and stay signed in');
  assert.equal((await store.listDefaultTracks()).length, 1);
  assert.ok(!fs.existsSync(legacyFile) && fs.existsSync(`${legacyFile}.imported`));
  store.close();

  fs.writeFileSync(legacyFile, JSON.stringify({ races: { r2: { ...race, id: 'r2' } } }));
  const again = await openStore({ dir: path.join(dir, 'db'), legacyFile, log: quiet });
  assert.equal(again.imported, false, 'a database with data in it is never overwritten by an import');
  assert.equal(await again.store.getRace('r2'), null);
  again.store.close();
});

test('importLegacy copes with an empty or partial file', async () => {
  const store = new SqliteStore(':memory:');
  await importLegacy(store, {});
  await importLegacy(store, { races: {}, runs: [] });
  assert.equal(store.isEmpty(), true);
});

test('npm run admin: grant, revoke, list and backup', async () => {
  const dir = tmp();
  const store = new SqliteStore(path.join(dir, 'a.db'));
  await store.putUser(user('Robin'));
  await store.putUser(user('Maggie'));
  assert.deepEqual(await runAdminCommand(store, ['grant', 'ROBIN']), ['Robin is now an admin']);
  assert.equal((await store.getUser('robin')).admin, true);
  const list = await runAdminCommand(store, ['list']);
  assert.ok(list[0].startsWith('★ Robin') && list[1].startsWith('  Maggie'));
  await runAdminCommand(store, ['revoke', 'robin']);
  assert.equal((await store.getUser('robin')).admin, false);
  await assert.rejects(runAdminCommand(store, ['grant', 'nobody']), /create it in the game first/);
  await assert.rejects(runAdminCommand(store, ['grant']), /usage/);
  await assert.rejects(runAdminCommand(store, ['explode']), /usage/);

  const copy = path.join(dir, 'backup.db');
  await runAdminCommand(store, ['backup', copy]);
  const restored = new SqliteStore(copy);
  assert.equal((await restored.getUser('maggie')).name, 'Maggie');
  restored.close(); store.close();
});

test('the race API works end to end on SQLite', async () => {
  const api = createApi(new SqliteStore(':memory:'), { now: () => 1000, publishing: true });
  const call = (p, init) => api(new Request('http://x/api' + p, init));
  const code = encodeRace({ name: 'SQL ROAD', songId: null, theme: { preset: 'ice', custom: {} }, pieces: Array.from({ length: 8 }, () => ({ type: 'straight', zone: 'none', items: 'none' })) });
  const { id } = await (await call('/races', { method: 'POST', body: JSON.stringify({ code }) })).json();
  await call(`/races/${id}/runs`, { method: 'POST', body: JSON.stringify({ name: 'ME', timeMs: 42000 }) });
  assert.equal((await (await call(`/races/${id}`)).json()).plays, 1);
  assert.deepEqual(await (await call(`/races/${id}/leaderboard`)).json(), [{ name: 'ME', timeMs: 42000, verified: false }]);
});
