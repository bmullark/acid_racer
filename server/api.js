import { validateRaceCode, cleanName, LIMITS } from './validate.js';
import { Presence } from './presence.js';
import { createAccountRoutes } from './accountRoutes.js';
import { createAnalytics } from './analytics.js';
import { RateLimiter } from './rateLimit.js';
import { addressKey } from './client.js';

const ID_LENGTH = 12;
const MAX_LIST = 50;
const MAX_LEADERBOARD = 20;

/** First 12 hex characters of the SHA-256 of the code: the same race always gets the same id. */
export async function raceId(code) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, ID_LENGTH);
}

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const fail = (status, message) => json({ error: message }, status);

const publicRace = (r) => ({ id: r.id, code: r.code, name: r.name, songId: r.songId, theme: r.theme, weapon: r.weapon, pieces: r.pieces, createdAt: r.createdAt, plays: r.plays });

/**
 * The race-sharing API, written against web-standard Request / Response so the
 * same file runs under Node (server/dev.mjs) and on Cloudflare Workers.
 *
 *   POST /races                   { code }                      publish (idempotent: same code, same id)
 *   GET  /races/:id                                              fetch one (counts a play)
 *   GET  /races?sort=new|top&limit=n                             browse
 *   POST /races/:id/runs          { name, timeMs }               submit a time
 *   GET  /races/:id/leaderboard                                  best time per name
 *   POST /presence                { id }                        an open tab's heartbeat: { online }
 *   POST /visits, POST /visits/:id/plays                          cookieless visitor numbers (server/analytics.js)
 *   GET  /stats?days=n                                           those numbers, for an admin
 *   /auth/..., /tracks/...                                       accounts and the default tracks (server/accountRoutes.js)
 *
 * The /races routes answer 404 unless `publishing` is on: nothing in the game uses them yet, and an open door
 * nobody uses is only there for someone to fill the database through (docs/decisions/045-rate-limits.md).
 *
 * Paths may carry an /api prefix (nginx forwards /api/... unchanged).
 *
 * See docs/architecture/online.md for the plan this is stage 2 of.
 */
export function createApi(store, { now = () => Date.now(), presence = new Presence({ now }), limits = new RateLimiter({ now }), publishing = false } = {}) {
  const analytics = createAnalytics(store, { now });
  const accountRoutes = createAccountRoutes(store, { now, json, fail, analytics, limits });

  async function publish(request) {
    const body = await request.json().catch(() => null);
    let race;
    try { ({ race } = validateRaceCode(body?.code)); } catch (e) { return fail(400, e.message); }
    const id = await raceId(body.code);
    const existing = await store.getRace(id);
    if (existing) return json({ id, created: false });
    await store.putRace({ id, code: body.code, name: race.name, songId: race.songId, theme: race.theme.preset, weapon: race.weapon.id, pieces: race.pieces.length, createdAt: now(), plays: 0 });
    return json({ id, created: true }, 201);
  }

  async function fetchOne(id) {
    const race = await store.getRace(id);
    if (!race) return fail(404, 'no such race');
    race.plays++;
    await store.putRace(race);
    return json(publicRace(race));
  }

  async function browse(url) {
    const sort = url.searchParams.get('sort') === 'top' ? 'top' : 'new';
    const limit = Math.min(MAX_LIST, Math.max(1, Number(url.searchParams.get('limit')) || 20));
    const races = (await store.listRaces()).sort((a, b) => (sort === 'top' ? b.plays - a.plays : b.createdAt - a.createdAt));
    return json(races.slice(0, limit).map((r) => ({ ...publicRace(r), code: undefined })));
  }

  async function submitRun(id, request) {
    if (!(await store.getRace(id))) return fail(404, 'no such race');
    const body = await request.json().catch(() => null);
    const timeMs = Number(body?.timeMs);
    if (!Number.isFinite(timeMs) || timeMs < 1000 || timeMs > LIMITS.maxTimeMs) return fail(400, 'implausible time');
    const name = cleanName(body?.name) || 'ANON';
    await store.addRun({ raceId: id, name, timeMs: Math.round(timeMs), createdAt: now(), verified: false });     // verified by replay re-simulation in stage 3
    return json({ ok: true }, 201);
  }

  async function leaderboard(id) {
    if (!(await store.getRace(id))) return fail(404, 'no such race');
    const best = new Map();
    for (const run of await store.listRuns(id)) if (!best.has(run.name) || run.timeMs < best.get(run.name).timeMs) best.set(run.name, run);
    const rows = [...best.values()].sort((a, b) => a.timeMs - b.timeMs).slice(0, MAX_LEADERBOARD);
    return json(rows.map((r) => ({ name: r.name, timeMs: r.timeMs, verified: r.verified })));
  }

  async function ping(request) {
    const body = await request.json().catch(() => null);
    const online = presence.ping(body?.id);
    return online === null ? fail(400, 'bad id') : json({ online });
  }

  async function record(request, visitId, sub, client) {
    if (request.method !== 'POST') return fail(405, 'method not allowed');
    if (visitId && sub !== 'plays') return fail(404, 'not found');
    const body = await request.json().catch(() => null);
    return json({ counted: visitId ? await analytics.play(visitId, body) : await analytics.visit(body, client) });
  }

  /** `client` is what the transport knows about the caller: { ip, userAgent }. */
  return async function handle(request, client = {}) {
    const address = addressKey(client.ip);
    if (!limits.take('api', address)) return fail(429, 'too many requests, wait a minute');
    const url = new URL(request.url);
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts[0] === 'api') parts.shift();
    if (parts[0] === 'presence') return request.method === 'POST' ? ping(request) : fail(405, 'method not allowed');
    const [, id, sub] = parts;
    const { method } = request;
    try {
      const answered = await accountRoutes(request, parts, address);
      if (answered) return answered;
      if (parts[0] === 'visits') return await record(request, id, sub, client);
      if (parts[0] !== 'races' || !publishing) return fail(404, 'not found');
      if (!id) return method === 'POST' ? await publish(request) : method === 'GET' ? await browse(url) : fail(405, 'method not allowed');
      if (!sub) return method === 'GET' ? await fetchOne(id) : fail(405, 'method not allowed');
      if (sub === 'runs') return method === 'POST' ? await submitRun(id, request) : fail(405, 'method not allowed');
      if (sub === 'leaderboard') return method === 'GET' ? await leaderboard(id) : fail(405, 'method not allowed');
      return fail(404, 'not found');
    } catch (e) {
      console.error(e);
      return fail(500, 'server error');
    }
  };
}
