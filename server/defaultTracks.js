import { validateRaceCode } from './validate.js';
import { validCourse } from './room.js';

/**
 * The library's default tracks, as an admin has edited them. A library song ships with a layout in its
 * song.json; an admin can replace it for everyone with a track from the builder, stored here as a share
 * code (share/trackCodec.js) under the song's id. Players' games fetch the list when they open and race
 * the edited track in place of the shipped one. Deleting an entry brings the shipped layout back.
 *
 * A stored track is { songId, code, by, updatedAt }.
 */
export function createDefaultTracks(store, { now = () => Date.now() } = {}) {
  /** Every edited default track: { [songId]: { code, by, updatedAt } }. */
  async function list() {
    const out = {};
    for (const t of await store.listDefaultTracks()) out[t.songId] = { code: t.code, by: t.by, updatedAt: t.updatedAt };
    return out;
  }

  /** Save `body.code` as the default track of `songId`. Returns { ok } or { error, status }. */
  async function save(songId, body, user) {
    if (!validCourse({ songId })) return { error: 'not a library song', status: 400 };
    let race;
    try { ({ race } = validateRaceCode(body?.code)); } catch (e) { return { error: e.message, status: 400 }; }
    if (race.songId !== songId) return { error: 'that track is for a different song', status: 400 };
    await store.putDefaultTrack({ songId, code: body.code, by: user.name, updatedAt: now() });
    return { ok: true };
  }

  async function remove(songId) {
    await store.deleteDefaultTrack(songId);
    return { ok: true };
  }

  return { list, save, remove };
}
