import { $, setHidden } from '../util/dom.js';
import { toast } from '../ui/toast.js';
import { trackName } from '../race/course.js';
import { withDefaultTrack } from './defaultTracks.js';

/**
 * The song library: songs imported with tools/import-song.mjs live in
 * public/songs/<id>/ (song.json + audio + samples), listed in public/songs/index.json.
 */
let library = [];

const fetchJson = async (url) => (await fetch(url)).json();
const fetchBytes = async (url) => (await fetch(url)).arrayBuffer();

/** Fetch the index and fill the LIBRARY dropdown. A missing index just hides it. */
export async function initSongLibrary(app) {
  try { library = await fetchJson('songs/index.json'); } catch (e) { library = []; }
  const select = $('song-lib');
  select.innerHTML = '<option value="">LIBRARY…</option>' + library.map((e) => `<option value="${e.id}">${trackName(e)}${e.track ? ` · ${e.name}` : ''}</option>`).join('');
  setHidden(select, !library.length);
  select.onchange = () => { if (select.value) loadLibrarySong(app, select.value); };
}

export const libraryEntries = () => library;

/**
 * Fetch a library song and make it the one the audio engine holds: the mix, its cue samples
 * (drink, boost ...) and its instrument events. Touches nothing but the audio engine, so the menu
 * can race a library song without disturbing the track being built.
 * @returns {Promise<{entry: object, meta: object, events: object|null}|null>}
 */
export async function loadSongAssets(app, id) {
  const entry = library.find((e) => e.id === id);
  if (!entry) return null;
  const { audio } = app;
  const base = `songs/${entry.id}/`;
  const meta = withDefaultTrack(await fetchJson(base + 'song.json'), entry.id);        // an admin's edit of the track, if any
  const bytes = await fetchBytes(base + meta.audio);
  const events = meta.events ? await fetchJson(base + meta.events) : null;
  audio.clearSamples();
  await audio.loadArrayBuffer(bytes, meta.name || entry.name, { bpm: meta.bpm, offset: meta.offset || 0, cues: meta.cues || [], id: entry.id, finishBeat: meta.finishBeat });
  for (const [kind, file] of Object.entries(meta.samples || {})) await audio.addSample(kind, await fetchBytes(base + file));
  return { entry, meta, events };
}

/**
 * Load a library song: audio, cue samples and cues. The first time a song is
 * chosen its hand-built (or generated) layout replaces the current track;
 * after that your own edits are kept.
 */
export async function loadLibrarySong(app, id, { applyLayout = true } = {}) {
  const entry = library.find((e) => e.id === id);
  if (!entry) return false;
  const { project } = app;
  toast(`LOADING ${trackName(entry).toUpperCase()}…`, 15000);
  try {
    const firstTime = project.songId !== entry.id;
    const { meta, events } = await loadSongAssets(app, id);
    project.cues = meta.cues || [];
    project.events = events;
    project.bpmOverride = null;
    if (meta.theme && applyLayout && firstTime) project.theme = { preset: meta.theme.preset, custom: meta.theme.custom || {} };
    if (meta.weapon && applyLayout && firstTime) project.weapon = { ...meta.weapon };

    project.songId = entry.id;
    project.songName = meta.name || entry.name;
    if (applyLayout && firstTime && meta.layout) {
      project.replaceAll(meta.layout.map((p) => ({ zone: 'none', ...(typeof p === 'string' ? { type: p } : p) })));
      project.name = trackName(entry).toUpperCase().slice(0, 24);
    }
    project.emit();
    $('song-lib').value = entry.id;
    const pints = (meta.cues || []).filter((c) => c.kind === 'drink').length;
    toast(`${trackName(entry).toUpperCase()} · ${meta.bpm} BPM${pints ? ` · ${pints} PINTS` : ''}`);
    return true;
  } catch (e) {
    console.error(e);
    toast('COULD NOT LOAD THAT SONG');
    return false;
  }
}
