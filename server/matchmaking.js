import { MAX_PLAYERS, MAX_QUICK_SONGS } from '../src/net/protocol.js';
import { validCourse } from './room.js';

/**
 * Public-lobby matchmaking, kept apart from the sockets so it can be tested: which songs a request offers,
 * and which open public room a newcomer should land in.
 */

/** The valid library courses ({ songId }) in a 'quick' request's `songs`, de-duplicated and capped. */
export function coursePool(songs) {
  const ids = Array.isArray(songs) ? songs : [];
  const pool = [];
  for (const id of ids.slice(0, MAX_QUICK_SONGS)) {
    const course = { songId: id };
    if (validCourse(course) && !pool.some((c) => c.songId === id)) pool.push(course);
  }
  return pool;
}

/**
 * The open public lobby to join: still in its lobby, with a free grid slot, racing a track this player has.
 * The fullest one wins, so strangers gather in one room instead of spreading over many.
 * @param {Iterable<import('./room.js').Room>} rooms
 * @param {{ songId: string }[]} pool
 */
export function findPublicRoom(rooms, pool) {
  const mine = new Set(pool.map((c) => c.songId));
  const open = [...rooms].filter((r) => r.isPublic && r.phase === 'lobby' && r.racers.length < MAX_PLAYERS && mine.has(r.course?.songId));
  open.sort((a, b) => b.racers.length - a.racers.length);
  return open[0] ?? null;
}
