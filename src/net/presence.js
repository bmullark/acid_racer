import { raceServerUrl, presenceUrl } from './serverUrl.js';
import { PRESENCE_PING_MS } from './protocol.js';

/**
 * Tells the server this tab is open and learns how many are. A random id per tab, nothing else;
 * a hidden tab stops pinging and drops off the count. If the server cannot be reached the count
 * stays unknown (null) and the menu simply shows no number.
 */
export class PresenceClient {
  constructor(url = presenceUrl(raceServerUrl())) {
    this.url = url;
    this.id = `tab-${crypto.randomUUID()}`;
    this.online = null;
    this.listeners = new Set();
    this.timer = null;
  }

  start() {
    const tick = () => { if (document.visibilityState === 'visible') this.ping(); };
    document.addEventListener('visibilitychange', tick);
    this.timer = setInterval(tick, PRESENCE_PING_MS);
    tick();
  }

  async ping() {
    try {
      const res = await fetch(this.url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: this.id }) });
      if (res.ok) this.set((await res.json()).online);
    } catch (e) { this.set(null); }
  }

  set(online) {
    if (online === this.online) return;
    this.online = online;
    for (const fn of this.listeners) fn(online);
  }

  /** Call `fn` with the count now and on every change; returns the unsubscribe. */
  watch(fn) {
    this.listeners.add(fn);
    fn(this.online);
    return () => this.listeners.delete(fn);
  }
}
