import { $, setHidden } from '../util/dom.js';
import { toast } from '../ui/toast.js';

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
  select.innerHTML = '<option value="">LIBRARY…</option>' + library.map((e) => `<option value="${e.id}">${e.name}</option>`).join('');
  setHidden(select, !library.length);
  select.onchange = () => { if (select.value) loadLibrarySong(app, select.value); };
}

/**
 * Load a library song: audio, cue samples and cues. The first time a song is
 * chosen its hand-built (or generated) layout replaces the current track;
 * after that your own edits are kept.
 */
export async function loadLibrarySong(app, id, { applyLayout = true } = {}) {
  const entry = library.find((e) => e.id === id);
  if (!entry) return false;
  const { audio, project } = app;
  toast(`LOADING ${entry.name.toUpperCase()}…`, 15000);
  try {
    const base = `songs/${entry.id}/`;
    const meta = await fetchJson(base + 'song.json');
    const bytes = await fetchBytes(base + meta.audio);
    const firstTime = project.songId !== entry.id;
    project.cues = meta.cues || [];
    project.events = meta.events ? await fetchJson(base + meta.events) : null;
    audio.clearSamples();
    project.bpmOverride = null;
    await audio.loadArrayBuffer(bytes, meta.name || entry.name, { bpm: meta.bpm, offset: meta.offset || 0, cues: meta.cues || [], id: entry.id });
    for (const [kind, file] of Object.entries(meta.samples || {})) await audio.addSample(kind, await fetchBytes(base + file));

    project.songId = entry.id;
    project.songName = meta.name || entry.name;
    if (applyLayout && firstTime && meta.layout) {
      project.replaceAll(meta.layout.map((p) => ({ zone: 'none', ...(typeof p === 'string' ? { type: p } : p) })));
      project.name = (meta.name || entry.name).toUpperCase().slice(0, 24);
    }
    project.emit();
    $('song-lib').value = entry.id;
    const pints = (meta.cues || []).filter((c) => c.kind === 'drink').length;
    toast(`${(meta.name || entry.name).toUpperCase()} · ${meta.bpm} BPM${pints ? ` · ${pints} PINTS` : ''}`);
    return true;
  } catch (e) {
    console.error(e);
    toast('COULD NOT LOAD THAT SONG');
    return false;
  }
}
