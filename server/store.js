import fs from 'node:fs';

/**
 * Storage for the race API. Two implementations with the same async interface so
 * the API never knows which it has; a Cloudflare D1 / KV adapter would be a third.
 *
 *   getRace(id) / putRace(race) / listRaces() / addRun(run) / listRuns(raceId)
 *   getUser(key) / putUser(user)                                       accounts (server/accounts.js)
 *   getSession(key) / putSession(session) / deleteSession(key)
 *   listDefaultTracks() / putDefaultTrack(track) / deleteDefaultTrack(songId)    server/defaultTracks.js
 */
const emptyData = () => ({ races: {}, runs: [], users: {}, sessions: {}, defaultTracks: {} });

export class MemoryStore {
  constructor() { this.data = emptyData(); }

  async getRace(id) { return this.data.races[id] || null; }
  async putRace(race) { this.data.races[race.id] = race; await this.save(); return race; }
  async listRaces() { return Object.values(this.data.races); }
  async addRun(run) { this.data.runs.push(run); await this.save(); return run; }
  async listRuns(raceId) { return this.data.runs.filter((r) => r.raceId === raceId); }

  async getUser(key) { return this.data.users[key] || null; }
  async putUser(user) { this.data.users[user.key] = user; await this.save(); return user; }
  async getSession(key) { return this.data.sessions[key] || null; }
  async putSession(session) { this.data.sessions[session.key] = session; await this.save(); return session; }
  async deleteSession(key) { delete this.data.sessions[key]; await this.save(); }

  async listDefaultTracks() { return Object.values(this.data.defaultTracks); }
  async putDefaultTrack(track) { this.data.defaultTracks[track.songId] = track; await this.save(); return track; }
  async deleteDefaultTrack(songId) { delete this.data.defaultTracks[songId]; await this.save(); }

  async save() { /* in memory only */ }
}

/** The same, persisted to a JSON file after every write. For local development. */
export class FileStore extends MemoryStore {
  constructor(file) {
    super();
    this.file = file;
    try { this.data = { ...emptyData(), ...JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch (e) { /* first run */ }      // older files lack the account tables
  }

  async save() { fs.writeFileSync(this.file, JSON.stringify(this.data)); }
}
