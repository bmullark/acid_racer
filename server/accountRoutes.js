import { createAccounts } from './accounts.js';
import { createDefaultTracks } from './defaultTracks.js';

/**
 * The account and default-track routes of the API (paths after any /api prefix):
 *
 *   POST   /auth/register   { name, password }     -> { token, user: { name, admin } }
 *   POST   /auth/login      { name, password }     -> { token, user }
 *   POST   /auth/logout                            (the token rides in the X-Acid-Session header on every call)
 *   GET    /auth/me                                -> { user } or 401
 *   GET    /tracks                                 -> { [songId]: { code, by, updatedAt } }   everyone
 *   PUT    /tracks/:songId  { code }               admin only: make this the song's default track
 *   DELETE /tracks/:songId                         admin only: back to the track the song shipped with
 *
 *   GET    /stats?days=n                           admin only: visitor numbers (server/analytics.js)
 *
 * Returns a handler `(request, parts, address) => Response | null`; null means "not one of mine". `address` is
 * what the caller is rate-limited under (server/client.js).
 */
export function createAccountRoutes(store, { now, json, fail, analytics, limits }) {
  const accounts = createAccounts(store, { now, limits });
  const tracks = createDefaultTracks(store, { now });
  const body = (request) => request.json().catch(() => null);
  const answer = (result, ok = 200) => (result.error ? fail(result.status, result.error) : json(result, ok));

  async function auth(action, request, address) {
    if (request.method !== 'POST' && action !== 'me') return fail(405, 'method not allowed');
    if ((action === 'register' || action === 'login') && !limits.take(action, address)) return fail(429, 'too many tries, wait a while');
    switch (action) {
      case 'register': return answer(await accounts.register(await body(request)), 201);
      case 'login': return answer(await accounts.login(await body(request), address));
      case 'logout': await accounts.logout(request); return json({ ok: true });
      case 'me': {
        const user = await accounts.userFor(request);
        return user ? json({ user: { name: user.name, admin: user.admin } }) : fail(401, 'not signed in');
      }
      default: return fail(404, 'not found');
    }
  }

  async function defaultTracks(songId, request) {
    if (!songId) return request.method === 'GET' ? json(await tracks.list()) : fail(405, 'method not allowed');
    if (request.method !== 'PUT' && request.method !== 'DELETE') return fail(405, 'method not allowed');
    const user = await accounts.userFor(request);
    if (!user) return fail(401, 'sign in first');
    if (!user.admin) return fail(403, 'only an admin can change the default tracks');
    return answer(request.method === 'PUT' ? await tracks.save(songId, await body(request), user) : await tracks.remove(songId));
  }

  async function stats(request) {
    if (request.method !== 'GET') return fail(405, 'method not allowed');
    const user = await accounts.userFor(request);
    if (!user?.admin) return fail(403, 'only an admin can see the numbers');
    return json(await analytics.report(new URL(request.url).searchParams.get('days') ?? undefined));
  }

  return async function route(request, parts, address) {
    if (parts[0] === 'auth') return auth(parts[1], request, address);
    if (parts[0] === 'stats') return stats(request);
    if (parts[0] === 'tracks') return defaultTracks(parts[1], request);
    return null;
  };
}
