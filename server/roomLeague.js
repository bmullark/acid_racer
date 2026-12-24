import { League } from '../src/race/league.js';
import { MAX_LEAGUE_RACES } from '../src/net/protocol.js';

const SONG_ID = /^[a-z0-9-]{1,64}$/;

/** A league's track list as a client sent it: 2 to MAX_LEAGUE_RACES library ids, or null. */
export function cleanLeagueSongs(songs) {
  if (!Array.isArray(songs) || songs.length < 2 || songs.length > MAX_LEAGUE_RACES) return null;
  return songs.every((id) => typeof id === 'string' && SONG_ID.test(id)) ? [...songs] : null;
}

/**
 * A private room's league: the same points as a league against the AI (race/league.js), but the racers are the
 * people in the room, keyed by player id. Someone who joins halfway starts on zero; someone who leaves keeps
 * their row, under the name they raced with.
 */
export class RoomLeague {
  constructor(songs) {
    this.league = new League(songs, []);
    this.names = {};
  }

  get songs() { return this.league.courseIds; }
  get course() { return { songId: this.league.courseId }; }
  get done() { return this.league.done; }

  /** A race ended: `order` is [{ id }] first to last, `players` the room's players (for their names). */
  record(order, players) {
    for (const { id } of order) this.names[id] = players.get(id)?.name ?? this.names[id] ?? 'RACER';
    this.league.record(order.map((o) => o.id));
  }

  /** What the room message carries. */
  summary() {
    const { league } = this;
    return {
      races: league.courseIds.length, round: league.round, done: league.done,
      standings: league.standings().map(({ id, points, wins }) => ({ id, name: this.names[id], points, wins })),
    };
  }
}
