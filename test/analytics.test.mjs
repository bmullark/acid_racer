import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApi } from '../server/api.js';
import { ANALYTICS_LIMITS } from '../server/analytics.js';
import { runAdminCommand } from '../server/adminCommands.js';
import { MemoryStore } from '../server/store.js';
import { SqliteStore } from '../server/sqliteStore.js';
import { SESSION_HEADER } from '../server/accounts.js';
import { visitSource, optedOut, raceMode } from '../src/net/visit.js';

const DAY = 86_400_000;
const STORES = { memory: () => new MemoryStore(), sqlite: () => new SqliteStore(':memory:') };
const ann = { ip: '203.0.113.7', userAgent: 'Mozilla/5.0 (iPhone)' }, bob = { ip: '203.0.113.8', userAgent: 'Mozilla/5.0 (Macintosh)' };

function setup(store) {
  const clock = { t: 100 * DAY };
  const api = createApi(store, { now: () => clock.t });
  const post = async (path, body, client) => (await api(new Request(`http://x/api${path}`, { method: 'POST', body: JSON.stringify(body) }), client)).json();
  const admin = async () => {
    const { token } = await post('/auth/register', { name: 'Robin', password: 'correct horse' });
    await store.setAdmin('robin', true);
    return async (days = 30) => (await api(new Request(`http://x/api/stats?days=${days}`, { headers: { [SESSION_HEADER]: token } }))).json();
  };
  return { api, post, clock, admin };
}
const both = (name, fn) => { for (const [kind, make] of Object.entries(STORES)) test(`${name} [${kind}]`, async () => { const store = make(); await fn({ store, ...setup(store) }); }); };

both('visits, races and time on the site add up in the report', async ({ post, clock, admin }) => {
  const stats = await admin();
  await post('/visits', { id: 'visit-aaaa', source: 'reddit.com', place: 'Europe/Dublin', device: 'touch' }, ann);
  await post('/visits', { id: 'visit-bbbb', source: '', place: 'America/New_York', device: 'desktop' }, bob);
  await post('/visits', { id: 'visit-cccc', source: '', place: 'Europe/Dublin', device: 'touch' }, ann);
  clock.t += 300_000;
  await post('/visits', { id: 'visit-aaaa', seconds: 200 }, ann);
  await post('/visits', { id: 'visit-bbbb', seconds: 99999 }, bob);
  await post('/visits', { id: 'visit-aaaa', seconds: 10 }, ann);
  await post('/visits/visit-aaaa/plays', { n: 1, track: 'mumbro-top', mode: 'solo', finished: false }, ann);
  await post('/visits/visit-aaaa/plays', { n: 1, track: 'mumbro-top', mode: 'solo', finished: true }, ann);
  await post('/visits/visit-aaaa/plays', { n: 2, track: 'builder', mode: 'builder', finished: false }, ann);
  const r = await stats();
  assert.deepEqual([r.visitors, r.visits, r.raced, r.races, r.finished], [2, 3, 1, 2, 1]);
  assert.equal(r.medianSeconds, 200, 'time only goes up, and never past what the clock allows (0, 200, 300)');
  assert.deepEqual(r.sources, [['direct', 2], ['reddit.com', 1]]);
  assert.deepEqual(r.places[0], ['Europe/Dublin', 2]);
  assert.deepEqual(r.tracks, [['mumbro-top', 1], ['builder', 1]]);
});

both('nothing that identifies a person is stored, and tomorrow the same person is someone new', async ({ store, post, clock }) => {
  await post('/visits', { id: 'visit-day-1', source: '', place: 'Europe/Dublin' }, ann);
  clock.t += DAY;
  await post('/visits', { id: 'visit-day-2', source: '', place: 'Europe/Dublin' }, ann);
  const [one, two] = await store.listVisits(0);
  assert.notEqual(one.visitor, two.visitor);
  const kept = JSON.stringify([one, two]);
  assert.ok(!kept.includes(ann.ip) && !kept.includes('iPhone'));
});

both('old visits are deleted with their races', async ({ store, post, clock }) => {
  await post('/visits', { id: 'visit-old1' }, ann);
  await post('/visits/visit-old1/plays', { n: 1, track: 'a', mode: 'solo' }, ann);
  clock.t += (ANALYTICS_LIMITS.keepDays + 1) * DAY;
  await post('/visits', { id: 'visit-new1' }, ann);
  assert.deepEqual((await store.listVisits(0)).map((v) => v.id), ['visit-new1']);
  assert.deepEqual(await store.listPlays(0), []);
});

both('bots, junk and floods are not counted', async ({ store, post }) => {
  assert.equal((await post('/visits', { id: 'visit-bot1' }, { ip: '1.1.1.1', userAgent: 'Googlebot/2.1' })).counted, false);
  assert.equal((await post('/visits', { id: 'visit-none' }, {})).counted, false, 'no user agent');
  assert.equal((await post('/visits', { id: 'x' }, ann)).counted, false);
  assert.equal((await post('/visits', null, ann)).counted, false);
  assert.equal((await post('/visits/visit-nobody/plays', { n: 1, track: 'a', mode: 'solo' }, ann)).counted, false);
  await post('/visits', { id: 'visit-html', source: '<img src=x>', place: '<b>', device: 'fridge' }, ann);
  const [v] = await store.listVisits(0);
  assert.deepEqual([v.source, v.place, v.device], ['direct', 'unknown', 'desktop']);
  for (const bad of [{ n: 0 }, { n: 1.5 }, { n: 9999 }, { mode: 'hax' }, { track: '../etc' }]) {
    assert.equal((await post('/visits/visit-html/plays', { n: 1, track: 'a', mode: 'solo', ...bad }, ann)).counted, false);
  }
  for (let i = 0; i < ANALYTICS_LIMITS.visitsPerVisitor + 5; i++) await post('/visits', { id: `visit-flood-${i}` }, ann);
  assert.equal((await store.listVisits(0)).length, ANALYTICS_LIMITS.visitsPerVisitor);
});

both('only an admin sees the numbers', async ({ api, post }) => {
  const { token } = await post('/auth/register', { name: 'Nosy', password: 'correct horse' });
  assert.equal((await api(new Request('http://x/api/stats'))).status, 403);
  assert.equal((await api(new Request('http://x/api/stats', { headers: { [SESSION_HEADER]: token } }))).status, 403);
});

test('npm run admin -- stats prints the report', async () => {
  const store = new MemoryStore();
  await store.putVisit({ id: 'v', visitor: 'a', startedAt: Date.now() - 1000, seconds: 125, source: 'reddit.com', place: 'Europe/Dublin', device: 'touch' });
  const text = (await runAdminCommand(store, ['stats', '7'])).join('\n');
  assert.match(text, /last 7 days/);
  assert.match(text, /1 visitors.*2:05 median stay/);
  assert.match(text, /1 {2}reddit\.com/);
});

test('where a visit came from: ?ref=, else the referring site, never this one', () => {
  const at = (search = '') => ({ search, hostname: 'acidracer.ie' });
  assert.equal(visitSource(at(), 'https://www.reddit.com/r/webgames'), 'reddit.com');
  assert.equal(visitSource(at('?ref=CV'), 'https://www.reddit.com/'), 'cv');
  assert.equal(visitSource(at(), 'https://www.acidracer.ie/'), '');
  assert.equal(visitSource(at(), ''), '');
});

test('opting out, and the kinds of race', () => {
  assert.equal(optedOut({ globalPrivacyControl: true }), true);
  assert.equal(optedOut({ doNotTrack: '1' }), true);
  assert.equal(optedOut({ doNotTrack: null }), false);
  assert.deepEqual([{ online: { isPublic: true } }, { online: {} }, { league: {} }, { from: 'build' }, {}].map(raceMode), ['public', 'private', 'league', 'builder', 'solo']);
});
