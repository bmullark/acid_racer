import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SqliteStore } from './sqliteStore.js';

const here = path.dirname(fileURLToPath(import.meta.url));
/** The JSON file the server stored everything in before the database (decision 037). */
export const LEGACY_FILE = path.join(here, 'dev-data.json');

/**
 * Where the database lives: DATA_DIR (production: /var/lib/acidracer, outside the folder deploy.sh syncs),
 * else server/data/ for local development. Both are kept out of git.
 */
export const dataDir = (env = process.env) => env.DATA_DIR || path.join(here, 'data');

/** Copy everything from the old JSON file's data into an empty store. Users keep their password hashes; nobody is an admin. */
export async function importLegacy(store, data) {
  for (const race of Object.values(data.races || {})) await store.putRace(race);
  for (const run of data.runs || []) if (await store.getRace(run.raceId)) await store.addRun(run);
  for (const user of Object.values(data.users || {})) await store.putUser({ ...user, admin: false });
  for (const session of Object.values(data.sessions || {})) if (await store.getUser(session.user)) await store.putSession(session);
  for (const track of Object.values(data.defaultTracks || {})) await store.putDefaultTrack(track);
}

/**
 * Open (creating if needed) the database in `dir`. The first time, if the old JSON file exists, it is imported
 * and renamed dev-data.json.imported, kept as a backup. Returns { store, imported }.
 */
export async function openStore({ dir = dataDir(), legacyFile = LEGACY_FILE, log = console.log } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const store = new SqliteStore(path.join(dir, 'acidracer.db'));
  let imported = false;
  if (store.isEmpty() && fs.existsSync(legacyFile)) {
    await importLegacy(store, JSON.parse(fs.readFileSync(legacyFile, 'utf8')));
    fs.renameSync(legacyFile, `${legacyFile}.imported`);
    imported = true;
    log(`imported ${legacyFile} into the database (the file is now ${path.basename(legacyFile)}.imported)`);
  }
  return { store, imported };
}
