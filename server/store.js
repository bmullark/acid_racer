/**
 * The store interface the API is written against. Two implementations, so the API never knows which it has:
 * this one (in memory, for tests) and SqliteStore (server/sqliteStore.js, what the server runs). A Cloudflare D1
 * adapter would be a third (D1 is SQLite too).
 *
 *   getRace(id) / putRace(race) / listRaces() / addRun(run) / listRuns(raceId)
 *   getUser(key) / putUser(user) / setAdmin(key, on) / listUsers()       accounts (server/accounts.js)
 *   getSession(key) / putSession(session) / deleteSession(key) / deleteExpiredSessions(now)
 *   listDefaultTracks() / putDefaultTrack(track) / deleteDefaultTrack(songId)    server/defaultTracks.js
 *
 * putUser never changes a user's admin flag; only setAdmin does (the admin command, server/admin.mjs).
 */
export class MemoryStore {
  constructor() { this.data = { races: {}, runs: [], users: {}, sessions: {}, defaultTracks: {} }; }

  async getRace(id) { return this.data.races[id] || null; }
  async putRace(race) { this.data.races[race.id] = race; return race; }
  async listRaces() { return Object.values(this.data.races); }
  async addRun(run) { this.data.runs.push(run); return run; }
  async listRuns(raceId) { return this.data.runs.filter((r) => r.raceId === raceId); }

  async getUser(key) { return this.data.users[key] || null; }
  async putUser(user) { this.data.users[user.key] = { ...user, admin: this.data.users[user.key]?.admin ?? !!user.admin }; return user; }
  async setAdmin(key, on) { const u = this.data.users[key]; if (u) u.admin = !!on; return !!u; }
  async listUsers() { return Object.values(this.data.users); }

  async getSession(key) { return this.data.sessions[key] || null; }
  async putSession(session) { this.data.sessions[session.key] = session; return session; }
  async deleteSession(key) { delete this.data.sessions[key]; }
  async deleteExpiredSessions(now) { for (const [k, s] of Object.entries(this.data.sessions)) if (s.expires < now) delete this.data.sessions[k]; }

  async listDefaultTracks() { return Object.values(this.data.defaultTracks); }
  async putDefaultTrack(track) { this.data.defaultTracks[track.songId] = track; return track; }
  async deleteDefaultTrack(songId) { delete this.data.defaultTracks[songId]; }
}
