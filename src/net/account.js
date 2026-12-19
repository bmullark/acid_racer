import { raceServerUrl, apiUrl } from './serverUrl.js';

const TOKEN_KEY = 'acid_racer.session';
/** The header the session token travels in (server/accounts.js): not Authorization, which the site's basic auth needs. */
export const SESSION_HEADER = 'X-Acid-Session';

const remember = (token) => { try { if (token) localStorage.setItem(TOKEN_KEY, token); else localStorage.removeItem(TOKEN_KEY); } catch (e) { /* storage unavailable */ } };
const recall = () => { try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; } };

/**
 * The player's account on the race server: sign up, sign in, sign out, and the session token that
 * other calls (saving a default track) carry. `user` is { name, admin } or null.
 * Listeners added with watch() hear every change of user.
 */
export class Account {
  constructor(base = apiUrl(raceServerUrl())) {
    this.base = base;
    this.token = recall();
    this.user = null;
    this.listeners = new Set();
  }

  get isAdmin() { return !!this.user?.admin; }

  watch(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  set(user, token) {
    this.user = user;
    this.token = token;
    remember(token);
    for (const fn of this.listeners) fn(user);
  }

  /** A JSON call to the API with the session attached. Throws an Error with the server's message (and `status`). */
  async request(path, { method = 'GET', body } = {}) {
    const headers = { ...(body ? { 'content-type': 'application/json' } : {}), ...(this.token ? { [SESSION_HEADER]: this.token } : {}) };
    const res = await fetch(this.base + path, { method, headers, body: body && JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || `the server said ${res.status}`), { status: res.status });
    return data;
  }

  /** On start-up: check a remembered session is still good. A server that cannot be reached keeps it for later. */
  async restore() {
    if (!this.token) return;
    try { this.set((await this.request('/auth/me')).user, this.token); }
    catch (e) { if (e.status === 401) this.set(null, null); }
  }

  async signUp(name, password) { const r = await this.request('/auth/register', { method: 'POST', body: { name, password } }); this.set(r.user, r.token); }
  async signIn(name, password) { const r = await this.request('/auth/login', { method: 'POST', body: { name, password } }); this.set(r.user, r.token); }

  async signOut() {
    try { await this.request('/auth/logout', { method: 'POST' }); } catch (e) { /* signed out here either way */ }
    this.set(null, null);
  }
}
