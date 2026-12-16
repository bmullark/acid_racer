import fs from 'node:fs';

/**
 * Storage for the race API. Two implementations with the same async interface so
 * the API never knows which it has; a Cloudflare D1 / KV adapter would be a third.
 *
 *   getRace(id) / putRace(race) / listRaces() / addRun(run) / listRuns(raceId)
 */
export class MemoryStore {
  constructor() { this.data = { races: {}, runs: [] }; }

  async getRace(id) { return this.data.races[id] || null; }
  async putRace(race) { this.data.races[race.id] = race; await this.save(); return race; }
  async listRaces() { return Object.values(this.data.races); }
  async addRun(run) { this.data.runs.push(run); await this.save(); return run; }
  async listRuns(raceId) { return this.data.runs.filter((r) => r.raceId === raceId); }
  async save() { /* in memory only */ }
}

/** The same, persisted to a JSON file after every write. For local development. */
export class FileStore extends MemoryStore {
  constructor(file) {
    super();
    this.file = file;
    try { this.data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { /* first run */ }
  }

  async save() { fs.writeFileSync(this.file, JSON.stringify(this.data)); }
}
