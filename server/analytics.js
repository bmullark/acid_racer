const DAY_MS = 86_400_000;
export const ANALYTICS_LIMITS = { keepDays: 400, visitsPerVisitor: 50, playsPerVisit: 200, maxReportDays: 365, topRows: 15 };

const VISIT_ID = /^[a-z0-9-]{8,40}$/;
const HOST = /^[a-z0-9.-]{1,64}$/;
const PLACE = /^[A-Za-z]+(\/[A-Za-z0-9_+-]+){0,2}$/;
const TRACK = /^[a-z0-9-]{1,64}$/;
const MODES = ['solo', 'league', 'builder', 'private', 'public'];
const DEVICES = ['touch', 'desktop'];
const BOTS = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python/i;

const matching = (value, pattern, fallback) => (typeof value === 'string' && value.length <= 64 && pattern.test(value) ? value : fallback);
const randomHex = () => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');

/**
 * Visitor numbers without cookies: how many people come, from where, what they race and how long they stay.
 *
 * Nothing is written to or read back from the player's device, and no IP address is stored. "The same person
 * today" is a hash of their address and browser with a random salt that is thrown away at midnight UTC, so
 * nobody can be followed from one day to the next, by us or by anyone holding the database.
 * See docs/decisions/044-cookieless-analytics.md.
 *
 *   POST /visits             { id, source, place, device, seconds }   a visit starts, and later how long it has lasted
 *   POST /visits/:id/plays   { n, track, mode, finished }             the visit's nth race starts, and later finishes
 *
 * `client` is { ip, userAgent } from the transport.
 */
export function createAnalytics(store, { now = () => Date.now() } = {}) {
  let salt = null, saltDay = -1;

  async function visitorHash({ ip, userAgent }) {
    const day = Math.floor(now() / DAY_MS);
    if (day !== saltDay) {
      saltDay = day;
      salt = randomHex();
      await store.deleteVisitsBefore(now() - ANALYTICS_LIMITS.keepDays * DAY_MS);
    }
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}|${ip}|${userAgent}`));
    return [...new Uint8Array(digest)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  /** Start a visit, or bring its length up to date. False when it was not counted. */
  async function visit(body, client) {
    const id = matching(body?.id, VISIT_ID, null);
    if (!id || !client.userAgent || BOTS.test(client.userAgent)) return false;
    const known = await store.getVisit(id);
    if (known) {
      const possible = (now() - known.startedAt) / 1000;                      // nobody stays longer than the clock allows
      const seconds = Math.round(Math.min(Number(body.seconds) || 0, possible));
      if (seconds > known.seconds) await store.putVisit({ ...known, seconds });
      return true;
    }
    const visitor = await visitorHash(client);
    if (await store.countVisits(visitor) >= ANALYTICS_LIMITS.visitsPerVisitor) return false;
    await store.putVisit({
      id, visitor, startedAt: now(), seconds: 0,
      source: matching(body.source, HOST, 'direct'), place: matching(body.place, PLACE, 'unknown'),
      device: DEVICES.includes(body.device) ? body.device : 'desktop',
    });
    return true;
  }

  async function play(visitId, body) {
    const track = matching(body?.track, TRACK, null), { n, mode } = body ?? {};
    if (!track || !MODES.includes(mode) || !Number.isInteger(n) || n < 1 || n > ANALYTICS_LIMITS.playsPerVisit) return false;
    if (!(await store.getVisit(visitId))) return false;
    await store.putPlay({ visitId, n, track, mode, startedAt: now(), finished: body.finished === true });
    return true;
  }

  /** The numbers for the last `days` days. */
  async function report(days = 30) {
    const span = Math.min(ANALYTICS_LIMITS.maxReportDays, Math.max(1, Math.floor(Number(days)) || 30));
    const since = now() - span * DAY_MS;
    return summarise(await store.listVisits(since), await store.listPlays(since), span);
  }

  return { visit, play, report };
}

/** Count `rows` by `key`, most first: [[value, count], ...]. */
function tally(rows, key) {
  const counts = new Map();
  for (const row of rows) counts.set(row[key], (counts.get(row[key]) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, ANALYTICS_LIMITS.topRows);
}

function median(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b), mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

/** Visits and plays as a report. `visitors` adds up each day's different people: someone back tomorrow counts again. */
export function summarise(visits, plays, days) {
  return {
    days,
    visitors: new Set(visits.map((v) => v.visitor)).size,
    visits: visits.length,
    medianSeconds: median(visits.map((v) => v.seconds)),
    raced: new Set(plays.map((p) => p.visitId)).size,
    races: plays.length,
    finished: plays.filter((p) => p.finished).length,
    sources: tally(visits, 'source'),
    places: tally(visits, 'place'),
    devices: tally(visits, 'device'),
    tracks: tally(plays, 'track'),
    modes: tally(plays, 'mode'),
  };
}
