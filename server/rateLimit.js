const MINUTE = 60_000, HOUR = 60 * MINUTE;

/**
 * How much one address may do: `max` times in each `per` ms. Generous on purpose, since a house, a school or a
 * pub full of racers shares one address. See docs/decisions/045-rate-limits.md.
 */
export const RATE_LIMITS = {
  api: { max: 300, per: MINUTE },               // every API call
  register: { max: 20, per: HOUR },
  login: { max: 30, per: 10 * MINUTE },         // each try costs the server a password hash
  wrongPassword: { max: 5, per: MINUTE },       // counted per name *and* address, so a stranger cannot lock you out
  connect: { max: 60, per: MINUTE },            // WebSocket connections opened
  openRoom: { max: 30, per: HOUR },             // each private one is remembered, and pushes out the oldest
  joinRoom: { max: 30, per: MINUTE },           // slows down guessing at codes
};
export const MAX_SOCKETS_PER_ADDRESS = 40;
export const MAX_MESSAGES_PER_SECOND = 100;     // per socket; a racing client sends about 20

/** Counts in memory only: a restart forgets everyone, and prune() forgets an address once its window is over. */
export class RateLimiter {
  constructor({ now = () => Date.now(), rules = RATE_LIMITS } = {}) {
    this.now = now;
    this.rules = rules;
    this.windows = new Map();                   // "rule|key" -> { count, until }
  }

  current(rule, key) {
    const window = this.windows.get(`${rule}|${key}`);
    return window && window.until > this.now() ? window : null;
  }

  /** Has `key` used up its allowance? Does not count as a use. A null key (address unknown) never has. */
  spent(rule, key) { return key !== null && (this.current(rule, key)?.count ?? 0) >= this.rules[rule].max; }

  /** Use one. False when there are none left. */
  take(rule, key) {
    if (key === null) return true;
    if (this.spent(rule, key)) return false;
    const window = this.current(rule, key);
    if (window) window.count++;
    else this.windows.set(`${rule}|${key}`, { count: 1, until: this.now() + this.rules[rule].per });
    return true;
  }

  clear(rule, key) { this.windows.delete(`${rule}|${key}`); }

  prune() { for (const [id, window] of this.windows) if (window.until <= this.now()) this.windows.delete(id); }
}
