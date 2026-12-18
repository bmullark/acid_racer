/**
 * The library list (public/songs/index.json). A re-import refreshes what the importer measures
 * but keeps fields added by hand, such as the `soundcloud` link, so they survive a new bounce.
 */
export function upsertIndexEntry(index, entry) {
  const previous = index.find((e) => e.id === entry.id);
  return index.filter((e) => e.id !== entry.id).concat({ ...previous, ...entry });
}
