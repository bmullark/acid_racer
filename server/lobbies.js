import crypto from 'node:crypto';
import { Room } from './room.js';
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '../src/net/protocol.js';

const DAY_MS = 86_400_000;
export const LOBBY_LIMITS = { keepDays: 365, maxKept: 5000 };

function randomCode() {
  let code = '';
  for (const b of crypto.randomBytes(ROOM_CODE_LENGTH)) code += ROOM_CODE_ALPHABET[b % ROOM_CODE_ALPHABET.length];
  return code;
}

/**
 * What a private room leaves behind, so its invite link works again after everyone has gone or the server has
 * restarted: the code, and what it was racing. No names, no chat, no times. See docs/decisions/043-reusable-lobbies.md.
 *
 * A remembered lobby is { code, course, league, usedAt }; `league` is the list of library ids, or null.
 */
export class Lobbies {
  constructor(store, { now = () => Date.now() } = {}) {
    this.store = store;
    this.now = now;
  }

  /** A room code nobody is using and no old invite link points at. */
  async freeCode(rooms) {
    for (;;) {
      const code = randomCode();
      if (!rooms.has(code) && !(await this.store.getLobby(code))) return code;
    }
  }

  /** Keep a private room's code and track. */
  async remember(room) {
    if (room.isPublic || !room.course) return;
    const usedAt = this.now();
    await this.store.putLobby({ code: room.code, course: room.course, league: room.league?.songs ?? null, usedAt });
    await this.store.pruneLobbies(usedAt - LOBBY_LIMITS.keepDays * DAY_MS, LOBBY_LIMITS.maxKept);
  }

  /** A fresh, empty room under an old code, on the track it last raced (a league starts over). Null for a code we never gave out. */
  async reopen(code, io) {
    const kept = await this.store.getLobby(code);
    if (!kept) return null;
    const room = new Room(code, io);
    room.course = kept.course;
    if (kept.league) room.useLeague(kept.league);
    return room;
  }
}
