import { raceServerUrl, apiUrl } from './serverUrl.js';

const REPORT_MS = 60000;                  // phones often kill a page without a word, so the time so far goes out this often

/** The site a visitor followed a link from: `?ref=name` on the link if there is one, else the referring host. '' for none, or for this site. */
export function visitSource(location, referrer) {
  const named = new URLSearchParams(location.search).get('ref');
  if (named) return named.toLowerCase();
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, '');
    return host === location.hostname.replace(/^www\./, '') ? '' : host;
  } catch (e) { return ''; }
}

/** The browser asks not to be counted (Global Privacy Control, or the older Do Not Track). */
export const optedOut = (nav) => nav.globalPrivacyControl === true || nav.doNotTrack === '1';

/** What kind of race a setup is, for the numbers. */
export function raceMode(setup) {
  if (setup.online) return setup.online.isPublic ? 'public' : 'private';
  return setup.league ? 'league' : setup.from === 'build' ? 'builder' : 'solo';
}

/**
 * Tells the race server about this visit: where it came from, what it raced and how long the page was in
 * view. The id is made up for this page load and kept only in memory: no cookie, no storage, nothing to
 * ask consent for (docs/decisions/044-cookieless-analytics.md). A server that cannot be reached is ignored.
 */
export class Visit {
  constructor({ base = apiUrl(raceServerUrl()), send = fetch.bind(globalThis), now = () => performance.now() } = {}) {
    this.url = `${base}/visits`;
    this.send = send;
    this.now = now;
    this.id = crypto.randomUUID();
    this.on = false;
    this.queue = Promise.resolve();        // in order: the server must know the visit before its races
    this.seen = 0;                         // ms in view, up to the last time the page was hidden
    this.visibleSince = null;
    this.race = null;                      // { n, track, mode, finished }
  }

  start({ source, place, device }) {
    this.on = true;
    if (document.visibilityState === 'visible') this.visibleSince = this.now();
    this.post('', { id: this.id, source, place, device });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') { this.visibleSince ??= this.now(); return; }
      this.reportTime();
      this.seen = this.msInView;
      this.visibleSince = null;
    });
    setInterval(() => { if (this.visibleSince !== null) this.reportTime(); }, REPORT_MS);
  }

  get msInView() { return this.seen + (this.visibleSince === null ? 0 : this.now() - this.visibleSince); }

  reportTime() { this.post('', { id: this.id, seconds: Math.round(this.msInView / 1000) }); }

  raceStarted(setup) {
    this.race = { n: (this.race?.n ?? 0) + 1, track: setup.course.id, mode: raceMode(setup), finished: false };
    this.post(`/${this.id}/plays`, this.race);
  }

  raceFinished() {
    if (!this.race || this.race.finished) return;
    this.race = { ...this.race, finished: true };
    this.post(`/${this.id}/plays`, this.race);
  }

  /** `keepalive` lets the last report out of a page that is closing. No content type, so there is no CORS preflight. */
  post(path, body) {
    if (!this.on) return;
    const request = () => this.send(this.url + path, { method: 'POST', body: JSON.stringify(body), keepalive: true }).catch(() => {});
    if (document.visibilityState === 'hidden') request();
    else this.queue = this.queue.then(request);
  }
}
