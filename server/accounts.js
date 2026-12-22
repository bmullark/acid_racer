import { hashPassword, verifyPassword, newToken } from './passwords.js';
import { cleanName } from './validate.js';
import { AUTH_RULES } from '../src/net/authRules.js';

export const ACCOUNT_LIMITS = { ...AUTH_RULES, sessionDays: 30, maxFailures: 5, lockoutMs: 60_000 };
const DAY_MS = 86_400_000;

/** Names are unique whatever their case: "Robin" and "ROBIN" are one account. */
export const nameKey = (name) => cleanName(name).toLowerCase();

/** Sessions are stored by the SHA-256 of their token, so a copy of the data file cannot log anyone in. */
async function tokenKey(token) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * The session token a request carries, or null. It travels in its own header, not Authorization: the test
 * site sits behind nginx basic auth, which needs Authorization for itself.
 */
export const SESSION_HEADER = 'x-acid-session';
const bearer = (request) => /^[0-9a-f]{64}$/.exec(request.headers.get(SESSION_HEADER) || '')?.[0] ?? null;

/**
 * Player accounts: register, log in, log out, who am I. A user is { key, name, hash, createdAt }.
 * Who is an admin is not stored: it is the `admins` list (names, from the ADMIN_USERS environment
 * variable), so the role can only be given from the server, never through the API.
 *
 * Failed logins are counted per name; after `maxFailures` the name is locked for `lockoutMs`.
 */
export function createAccounts(store, { now = () => Date.now(), admins = [] } = {}) {
  const adminKeys = new Set(admins.map(nameKey).filter(Boolean));
  const failures = new Map();                     // name key -> { count, until }

  const publicUser = (user) => ({ name: user.name, admin: adminKeys.has(user.key) });

  async function startSession(user) {
    const token = newToken();
    await store.putSession({ key: await tokenKey(token), user: user.key, expires: now() + ACCOUNT_LIMITS.sessionDays * DAY_MS });
    return { token, user: publicUser(user) };
  }

  function checkCredentials(body) {
    const name = cleanName(body?.name);
    const password = body?.password;
    if (name.length < ACCOUNT_LIMITS.minName) return { error: `names need at least ${ACCOUNT_LIMITS.minName} letters or numbers` };
    if (typeof password !== 'string' || password.length < ACCOUNT_LIMITS.minPassword) return { error: `passwords need at least ${ACCOUNT_LIMITS.minPassword} characters` };
    if (password.length > ACCOUNT_LIMITS.maxPassword) return { error: 'that password is too long' };
    return { name, key: nameKey(name), password };
  }

  /** { token, user } for a new account, or { error, status }. */
  async function register(body) {
    const c = checkCredentials(body);
    if (c.error) return { error: c.error, status: 400 };
    if (await store.getUser(c.key)) return { error: 'that name is taken', status: 409 };
    const user = { key: c.key, name: c.name, hash: await hashPassword(c.password), createdAt: now() };
    await store.putUser(user);
    return startSession(user);
  }

  /** { token, user }, or { error, status }. */
  async function login(body) {
    const c = checkCredentials(body);
    if (c.error) return { error: 'wrong name or password', status: 401 };
    const lock = failures.get(c.key);
    if (lock && lock.until > now()) return { error: 'too many tries, wait a minute', status: 429 };
    const user = await store.getUser(c.key);
    if (!user || !(await verifyPassword(c.password, user.hash))) {
      const expired = lock && lock.until > 0;                // a lock that has run out starts the count again
      const count = (expired ? 0 : lock?.count ?? 0) + 1;
      failures.set(c.key, { count, until: count >= ACCOUNT_LIMITS.maxFailures ? now() + ACCOUNT_LIMITS.lockoutMs : 0 });
      return { error: 'wrong name or password', status: 401 };
    }
    failures.delete(c.key);
    return startSession(user);
  }

  /** The signed-in user ({ key, name, admin }) a request carries, or null. */
  async function userFor(request) {
    const token = bearer(request);
    if (!token) return null;
    const session = await store.getSession(await tokenKey(token));
    if (!session || session.expires < now()) return null;
    const user = await store.getUser(session.user);
    return user ? { key: user.key, ...publicUser(user) } : null;
  }

  async function logout(request) {
    const token = bearer(request);
    if (token) await store.deleteSession(await tokenKey(token));
  }

  return { register, login, logout, userFor };
}
