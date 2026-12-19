/**
 * The library list (public/songs/index.json). A re-import refreshes what the importer measures
 * but keeps fields added by hand, such as the `soundcloud` link, so they survive a new bounce.
 */
export function upsertIndexEntry(index, entry) {
  if (!index.some((e) => e.id === entry.id)) return index.concat(entry);
  return index.map((e) => (e.id === entry.id ? { ...e, ...entry } : e));          // in place: the order is the MUSIC screen's
}
