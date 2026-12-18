/**
 * Who has the game open right now. Each open tab sends a random id every PRESENCE_PING_MS; an id
 * counts as online until it has been silent for PRESENCE_EXPIRE_MS (src/net/protocol.js). Nothing about the player is
 * kept: not their IP, not their name. In memory only, so a restart resets it to zero.
 */
import { PRESENCE_EXPIRE_MS } from '../src/net/protocol.js';

const MAX_IDS = 5000;                     // a flood of made-up ids can inflate the count, never the memory
const ID_PATTERN = /^[a-z0-9-]{8,40}$/;

export class Presence {
  constructor({ now = () => Date.now() } = {}) {
    this.now = now;
    this.seen = new Map();
  }

  /** Record a ping; returns the online count, or null for an id that is not one of ours. */
  ping(id) {
    if (typeof id !== 'string' || !ID_PATTERN.test(id)) return null;
    this.prune();
    if (this.seen.size >= MAX_IDS && !this.seen.has(id)) return this.seen.size;
    this.seen.delete(id);
    this.seen.set(id, this.now());
    return this.seen.size;
  }

  get count() { this.prune(); return this.seen.size; }

  /** Map keeps insertion order and a ping re-inserts, so the oldest are first. */
  prune() {
    const cutoff = this.now() - PRESENCE_EXPIRE_MS;
    for (const [id, at] of this.seen) {
      if (at >= cutoff) break;
      this.seen.delete(id);
    }
  }
}
