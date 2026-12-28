import { encodeRace, decodeRace } from '../share/trackCodec.js';
import { $, setHidden } from '../util/dom.js';
import { toast } from '../ui/toast.js';
import { libraryEntries } from './songLibrary.js';
import { trackName } from '../race/course.js';

/**
 * The library's default tracks as an admin has edited them (server/defaultTracks.js). They are fetched
 * once when the game opens; from then on every place that reads a library song's song.json (the menu's
 * races, leagues, online rooms, the builder's LIBRARY list) gets the edited layout, world and weapon
 * in place of the shipped ones. Without a server the shipped tracks are raced, as before.
 */
let edited = {};                      // songId -> { code, by, updatedAt }

/** Fetch the edited default tracks. Never throws. */
export async function loadDefaultTracks(account) {
  try { edited = await account.request('/tracks'); } catch (e) { edited = {}; }
}

/** A song.json with an admin's edited track in place of its shipped layout, world and weapon. */
export function withDefaultTrack(meta, songId) {
  const entry = edited[songId];
  if (!entry) return meta;
  try {
    const race = decodeRace(entry.code);
    return { ...meta, layout: race.pieces, theme: race.theme, weapon: race.weapon };
  } catch (e) {
    console.error(`the edited default track for ${songId} cannot be read`, e);
    return meta;
  }
}

const isLibrarySong = (songId) => !!songId && libraryEntries().some((e) => e.id === songId);

/**
 * The builder's admin buttons: SAVE AS DEFAULT makes the track in the builder the one everybody races for
 * its library song; SHIPPED TRACK throws an edit away. They show only to an admin, on a library song.
 * Returns the function that re-checks that (call it once the library has loaded).
 */
export function bindDefaultTrackControls(app) {
  const { project, account } = app;
  const save = $('btn-default-save'), revert = $('btn-default-revert');
  const refresh = () => {
    const show = account.isAdmin && isLibrarySong(project.songId);
    setHidden(save, !show);
    setHidden(revert, !show || !edited[project.songId]);
  };
  account.watch(refresh);
  project.onChange(refresh);

  save.onclick = async () => {
    const songId = project.songId;
    if (!confirm(`Make this the default track for ${trackName(libraryEntries().find((e) => e.id === songId))}? Everyone will race it.`)) return;
    try {
      const code = encodeRace(project.toJSON());
      await account.request(`/tracks/${songId}`, { method: 'PUT', body: { code } });
      edited[songId] = { code, by: account.user.name, updatedAt: Date.now() };
      toast('SAVED · THIS IS NOW THE DEFAULT TRACK');
    } catch (e) { toast(`COULD NOT SAVE: ${e.message.toUpperCase()}`, 4000); }
    refresh();
  };
  revert.onclick = async () => {
    const songId = project.songId;
    if (!confirm('Throw away the edited default track? Everyone goes back to the track the song shipped with.')) return;
    try {
      await account.request(`/tracks/${songId}`, { method: 'DELETE' });
      delete edited[songId];
      toast('DEFAULT TRACK RESET TO THE SHIPPED ONE');
    } catch (e) { toast(`COULD NOT RESET: ${e.message.toUpperCase()}`, 4000); }
    refresh();
  };
  refresh();
  return refresh;
}
