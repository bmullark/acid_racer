import Database from 'better-sqlite3';

/**
 * The production store: one SQLite file (better-sqlite3), with the same async interface as MemoryStore
 * (server/store.js), so the API never knows which it has. See docs/decisions/037-sqlite-database.md.
 *
 * The schema is versioned with SQLite's user_version: MIGRATIONS[i] takes the file from version i to i + 1.
 * Only ever append a migration; never edit one that has shipped.
 */
const MIGRATIONS = [
  `CREATE TABLE races (id TEXT PRIMARY KEY, code TEXT NOT NULL, name TEXT NOT NULL, song_id TEXT, theme TEXT, weapon TEXT,
     pieces INTEGER NOT NULL, created_at INTEGER NOT NULL, plays INTEGER NOT NULL DEFAULT 0);
   CREATE TABLE runs (id INTEGER PRIMARY KEY AUTOINCREMENT, race_id TEXT NOT NULL REFERENCES races(id), name TEXT NOT NULL,
     time_ms INTEGER NOT NULL, created_at INTEGER NOT NULL, verified INTEGER NOT NULL DEFAULT 0);
   CREATE INDEX runs_by_race ON runs(race_id);
   CREATE TABLE users (key TEXT PRIMARY KEY, name TEXT NOT NULL, hash TEXT NOT NULL, admin INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
   CREATE TABLE sessions (key TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(key), expires INTEGER NOT NULL);
   CREATE TABLE default_tracks (song_id TEXT PRIMARY KEY, code TEXT NOT NULL, by TEXT NOT NULL, updated_at INTEGER NOT NULL);`,
];

const race = (r) => r && { id: r.id, code: r.code, name: r.name, songId: r.song_id, theme: r.theme, weapon: r.weapon, pieces: r.pieces, createdAt: r.created_at, plays: r.plays };
const run = (r) => ({ raceId: r.race_id, name: r.name, timeMs: r.time_ms, createdAt: r.created_at, verified: !!r.verified });
const user = (r) => r && { key: r.key, name: r.name, hash: r.hash, admin: !!r.admin, createdAt: r.created_at };
const track = (r) => ({ songId: r.song_id, code: r.code, by: r.by, updatedAt: r.updated_at });

/** Bring a database up to the latest schema. Returns the version it is at. */
export function migrate(db) {
  const from = db.pragma('user_version', { simple: true });
  for (let v = from; v < MIGRATIONS.length; v++) {
    db.transaction(() => { db.exec(MIGRATIONS[v]); db.pragma(`user_version = ${v + 1}`); })();
  }
  return MIGRATIONS.length;
}

export class SqliteStore {
  /** @param {string} file a path, or ':memory:' */
  constructor(file) {
    this.db = new Database(file);
    this.db.pragma('journal_mode = WAL');               // the admin command can write while the server runs
    this.db.pragma('foreign_keys = ON');
    migrate(this.db);
    const q = (sql) => this.db.prepare(sql);
    this.sql = {
      getRace: q('SELECT * FROM races WHERE id = ?'),
      putRace: q(`INSERT INTO races (id, code, name, song_id, theme, weapon, pieces, created_at, plays)
                  VALUES (@id, @code, @name, @songId, @theme, @weapon, @pieces, @createdAt, @plays)
                  ON CONFLICT(id) DO UPDATE SET plays = excluded.plays, name = excluded.name`),
      listRaces: q('SELECT * FROM races'),
      addRun: q('INSERT INTO runs (race_id, name, time_ms, created_at, verified) VALUES (@raceId, @name, @timeMs, @createdAt, @verified)'),
      listRuns: q('SELECT * FROM runs WHERE race_id = ?'),
      getUser: q('SELECT * FROM users WHERE key = ?'),
      putUser: q(`INSERT INTO users (key, name, hash, admin, created_at) VALUES (@key, @name, @hash, @admin, @createdAt)
                  ON CONFLICT(key) DO UPDATE SET name = excluded.name, hash = excluded.hash`),
      setAdmin: q('UPDATE users SET admin = ? WHERE key = ?'),
      listUsers: q('SELECT * FROM users ORDER BY created_at'),
      getSession: q('SELECT * FROM sessions WHERE key = ?'),
      putSession: q('INSERT OR REPLACE INTO sessions (key, user, expires) VALUES (@key, @user, @expires)'),
      deleteSession: q('DELETE FROM sessions WHERE key = ?'),
      pruneSessions: q('DELETE FROM sessions WHERE expires < ?'),
      listTracks: q('SELECT * FROM default_tracks'),
      putTrack: q(`INSERT INTO default_tracks (song_id, code, by, updated_at) VALUES (@songId, @code, @by, @updatedAt)
                   ON CONFLICT(song_id) DO UPDATE SET code = excluded.code, by = excluded.by, updated_at = excluded.updated_at`),
      deleteTrack: q('DELETE FROM default_tracks WHERE song_id = ?'),
      isEmpty: q('SELECT (SELECT COUNT(*) FROM races) + (SELECT COUNT(*) FROM users) AS n'),
    };
  }

  async getRace(id) { return race(this.sql.getRace.get(id)) || null; }
  async putRace(r) { this.sql.putRace.run({ songId: null, theme: null, weapon: null, ...r }); return r; }
  async listRaces() { return this.sql.listRaces.all().map(race); }
  async addRun(r) { this.sql.addRun.run({ ...r, verified: r.verified ? 1 : 0 }); return r; }
  async listRuns(raceId) { return this.sql.listRuns.all(raceId).map(run); }

  /** Saving a user never changes their admin flag: only setAdmin does (the admin command). */
  async getUser(key) { return user(this.sql.getUser.get(key)) || null; }
  async putUser(u) { this.sql.putUser.run({ ...u, admin: u.admin ? 1 : 0 }); return u; }
  async setAdmin(key, on) { return this.sql.setAdmin.run(on ? 1 : 0, key).changes > 0; }
  async listUsers() { return this.sql.listUsers.all().map(user); }

  async getSession(key) { return this.sql.getSession.get(key) || null; }
  async putSession(s) { this.sql.putSession.run(s); return s; }
  async deleteExpiredSessions(now) { this.sql.pruneSessions.run(now); }
  async deleteSession(key) { this.sql.deleteSession.run(key); }

  async listDefaultTracks() { return this.sql.listTracks.all().map(track); }
  async putDefaultTrack(t) { this.sql.putTrack.run(t); return t; }
  async deleteDefaultTrack(songId) { this.sql.deleteTrack.run(songId); }

  /** True before anything has been saved (the one-time import of the old JSON file only runs then). */
  isEmpty() { return this.sql.isEmpty.get().n === 0; }

  /** Copy the whole database to `file` (SQLite's online backup: safe while the server runs). */
  backup(file) { return this.db.backup(file); }

  close() { this.db.close(); }
}
