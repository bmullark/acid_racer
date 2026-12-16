import './styles/main.css';
import { createApp } from './app/context.js';
import { initSongLibrary, loadLibrarySong } from './app/songLibrary.js';
import { bindSongControls } from './app/songControls.js';
import { bindProjectControls } from './app/projectControls.js';
import { $ } from './util/dom.js';
import { bindWorldPanel } from './ui/worldPanel.js';
import { codeFromHash, decodeRace } from './share/trackCodec.js';
import { toast } from './ui/toast.js';

/**
 * Bootstrap: build the app context, wire the controls, load a song, start the frame loop.
 * Everything interesting lives in the modules this file imports.
 */
const app = createApp();
bindSongControls(app);
bindProjectControls(app);
bindWorldPanel(app);

let last = performance.now();
let clock = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;
  if (app.mode === 'build') app.editor.update(dt, clock);
  else app.race.update(dt);
  requestAnimationFrame(frame);
}

/** The project remembers its song; fall back to the built-in demo. */
async function loadStartingSong() {
  await initSongLibrary(app);
  loadSharedRace();
  const restored = app.project.songId ? await loadLibrarySong(app, app.project.songId, { applyLayout: false }) : false;
  if (restored) return;
  try { await app.audio.loadDemo(); } catch (e) { console.error('demo render failed', e); }
}

/** A link like  #race=<code>  carries a whole race (see share/trackCodec.js). */
function loadSharedRace() {
  const code = codeFromHash(location.hash);
  if (!code) return;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const shared = decodeRace(code);
    app.project.fromJSON(shared);
    app.editor.select(app.project.pieces.length - 1);
    toast(`Loaded shared race "${shared.name}"`);
  } catch (e) {
    toast(`Could not open that link: ${e.message}`);
  }
}

loadStartingSong().then(() => {
  $('loading').classList.add('done');
  requestAnimationFrame(frame);
});

// debug / test hook (used by the browser checks in docs/development/testing.md)
window.__acid = Object.assign(app, { loadLibrarySong: (id, opts) => loadLibrarySong(app, id, opts) });
