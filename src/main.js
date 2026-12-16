import { World } from './gfx/world.js';
import { AudioEngine } from './audio/engine.js';
import { Project, STARTER } from './project.js';
import { Editor } from './ui/editor.js';
import { Race } from './race.js';
import { $ } from './util.js';

const world = new World($('view'));
const audio = new AudioEngine();
const project = new Project();
const editor = new Editor({ world, project, audio });
const race = new Race({ world, audio, project, onExit: () => setMode('build') });

let mode = 'build';
editor.setActive(true);
let last = performance.now();
let clock = 0;

function toast(msg, ms = 2400) {
  const t = $('toast');
  t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toast.h);
  toast.h = setTimeout(() => t.classList.add('hidden'), ms);
}

function setMode(m) {
  mode = m;
  const racing = m === 'race';
  $('build-ui').classList.toggle('hidden', racing);
  $('race-ui').classList.toggle('hidden', !racing);
  $('view').style.cursor = racing ? 'none' : 'grab';
  editor.setActive(!racing);
  if (racing) {
    race.attach();
    race.start();
  } else {
    race.detach();
    race.stop();
    editor.refresh(true);
  }
}

// -------------------------------------------------------------- song loading
async function loadSongFile(file) {
  if (!file) return;
  project.cues = []; project.songId = null;
  toast('ANALYSING ' + file.name.toUpperCase() + '…', 8000);
  try {
    const data = await file.arrayBuffer();
    await audio.loadArrayBuffer(data, file.name.replace(/\.[^.]+$/, ''));
    project.bpmOverride = null;
    project.songName = file.name;
    audio.song.bpm = audio.song.detectedBpm;
    project.emit();
    toast(`LOADED · ${audio.song.detectedBpm} BPM · ${audio.song.drops.length} DROPS FOUND`);
  } catch (e) {
    console.error(e);
    toast('COULD NOT DECODE THAT FILE');
  }
}

$('btn-song').onclick = () => $('file-song').click();
$('file-song').onchange = (e) => loadSongFile(e.target.files[0]);
$('btn-demo').onclick = async () => {
  toast('RENDERING DEMO…', 8000);
  project.cues = []; project.songId = null;
  await audio.loadDemo();
  project.bpmOverride = null;
  project.emit();
  toast('DEMO LOADED · 128 BPM');
};
$('btn-preview').onclick = () => { audio.ensure(); editor.togglePreview(); };

// -------------------------------------------------------------- song library
// public/songs/index.json -> [{ id, name }];  public/songs/<id>/song.json (see tools/import-song.mjs)
let library = [];
async function loadLibrarySong(id, { applyLayout = true } = {}) {
  const entry = library.find((e) => e.id === id);
  if (!entry) return false;
  toast('LOADING ' + entry.name.toUpperCase() + '…', 15000);
  try {
    const base = `songs/${entry.id}/`;
    const meta = await (await fetch(base + 'song.json')).json();
    const data = await (await fetch(base + meta.audio)).arrayBuffer();
    project.cues = meta.cues || [];
    const firstTime = project.songId !== entry.id;
    project.bpmOverride = null;
    await audio.loadArrayBuffer(data, meta.name || entry.name, { bpm: meta.bpm, offset: meta.offset || 0, cues: meta.cues || [], id: entry.id });
    for (const [k, file] of Object.entries(meta.samples || {})) {
      await audio.addSample(k, await (await fetch(base + file)).arrayBuffer());
    }
    project.songId = entry.id; project.songName = meta.name || entry.name;
    if (applyLayout && firstTime && meta.layout) {
      project.replaceAll(meta.layout.map((p) => (typeof p === 'string' ? { type: p, zone: 'none' } : { zone: 'none', ...p })));
      project.name = (meta.name || entry.name).toUpperCase().slice(0, 24);
      $('proj-name').value = project.name;
    }
    project.emit();
    $('song-lib').value = entry.id;
    const pints = (meta.cues || []).filter((c) => c.kind === 'drink').length;
    toast(`${(meta.name || entry.name).toUpperCase()} · ${meta.bpm} BPM${pints ? ' · ' + pints + ' PINTS' : ''}`);
    return true;
  } catch (e) {
    console.error(e);
    toast('COULD NOT LOAD THAT SONG');
    return false;
  }
}
async function initLibrary() {
  try {
    library = await (await fetch('songs/index.json')).json();
  } catch (e) { library = []; }
  const sel = $('song-lib');
  sel.innerHTML = '<option value="">LIBRARY…</option>' + library.map((e) => `<option value="${e.id}">${e.name}</option>`).join('');
  sel.classList.toggle('hidden', !library.length);
  sel.onchange = () => { if (sel.value) loadLibrarySong(sel.value); };
}

function setBpm(v) {
  v = Math.max(60, Math.min(200, v));
  project.bpmOverride = v;
  if (audio.song) audio.song.bpm = v;
  project.emit();
}
$('bpm').onchange = (e) => setBpm(parseFloat(e.target.value) || 120);
$('btn-half').onclick = () => setBpm(audio.bpm / 2);
$('btn-double').onclick = () => setBpm(audio.bpm * 2);

$('proj-name').oninput = (e) => { project.name = e.target.value.toUpperCase(); project.persist(); };

// -------------------------------------------------------------- file i/o
$('btn-export').onclick = () => {
  const blob = new Blob([JSON.stringify(project.toJSON(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (project.name || 'track').toLowerCase().replace(/[^a-z0-9]+/g, '_') + '.acidtrack.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('btn-import').onclick = () => $('file-import').click();
$('file-import').onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try { project.fromJSON(JSON.parse(await f.text())); toast('TRACK LOADED' + (project.songName ? ' · RELOAD SONG: ' + project.songName : '')); }
  catch (err) { toast('NOT A VALID TRACK FILE'); }
  e.target.value = '';
};
$('btn-reset').onclick = () => {
  if (!confirm('Replace the current track with the starter layout?')) return;
  project.replaceAll(STARTER.map((p) => ({ ...p })));
  editor.select(project.pieces.length - 1);
};

const REZ = [240, 360, 480];
let rezI = 0;
$('btn-rez').onclick = () => {
  rezI = (rezI + 1) % REZ.length;
  world.setRez(REZ[rezI]);
  $('btn-rez').textContent = REZ[rezI] + 'p';
};

$('btn-race').onclick = () => setMode('race');
$('btn-retry').onclick = () => race.start();
$('btn-back').onclick = () => setMode('build');
window.addEventListener('keydown', (e) => {
  if (mode === 'build' && e.key === 'Enter' && e.target.tagName !== 'INPUT') setMode('race');
});

// drag & drop a song anywhere
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  e.preventDefault();
  const f = e.dataTransfer.files[0];
  if (f && f.type.startsWith('audio')) loadSongFile(f);
  else if (f && f.name.endsWith('.json')) f.text().then((t) => { try { project.fromJSON(JSON.parse(t)); } catch (err) { toast('NOT A VALID TRACK FILE'); } });
});

// -------------------------------------------------------------- loop
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;
  if (mode === 'build') editor.update(dt, clock);
  else race.update(dt);
  requestAnimationFrame(frame);
}

(async () => {
  await initLibrary();
  let ok = false;
  if (project.songId) ok = await loadLibrarySong(project.songId, { applyLayout: false });
  if (!ok) {
    try {
      await audio.loadDemo();
    } catch (e) {
      console.error('demo render failed', e);
    }
  }
  $('loading').classList.add('done');
  requestAnimationFrame(frame);
})();

// debug / test hooks
window.__acid = { world, audio, project, editor, race, setMode, loadLibrarySong };
