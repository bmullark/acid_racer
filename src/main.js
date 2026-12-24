import './styles/main.css';
import { createApp } from './app/context.js';
import { initSongLibrary, loadLibrarySong } from './app/songLibrary.js';
import { bindSongControls } from './app/songControls.js';
import { bindProjectControls } from './app/projectControls.js';
import { $ } from './util/dom.js';
import { bindWorldPanel } from './ui/worldPanel.js';
import { codeFromHash } from './share/trackCodec.js';
import { joinCodeFromHash, decodeChallenge } from './share/challenge.js';
import { roomCodeFromHash } from './net/serverUrl.js';
import { toast } from './ui/toast.js';
import { Menu } from './ui/menu/menu.js';
import { bindRaceFlow } from './app/raceFlow.js';
import { PresenceClient } from './net/presence.js';
import { Visit, visitSource, optedOut } from './net/visit.js';
import { isTouchDevice } from './ui/touchControls.js';
import { MenuRadio } from './audio/menuRadio.js';
import { SoundSettings } from './app/soundSettings.js';
import { Account } from './net/account.js';
import { bindAccountButton } from './ui/auth/accountButton.js';
import { loadDefaultTracks, bindDefaultTrackControls } from './app/defaultTracks.js';

/**
 * Bootstrap: build the app context, wire the controls, load a song, start the frame loop.
 * Everything interesting lives in the modules this file imports.
 */
const app = createApp();
bindSongControls(app);
bindProjectControls(app);
bindWorldPanel(app);
app.account = new Account();
const refreshDefaultTrackControls = bindDefaultTrackControls(app);
bindAccountButton(app);
app.presence = new PresenceClient();
app.presence.start();
app.visit = new Visit();
if (!optedOut(navigator)) app.visit.start({ source: visitSource(location, document.referrer), place: Intl.DateTimeFormat().resolvedOptions().timeZone, device: isTouchDevice() ? 'touch' : 'desktop' });
app.radio = new MenuRadio();
app.sound = new SoundSettings(app);
app.menu = new Menu(app);
bindRaceFlow(app);

let last = performance.now();
let clock = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;
  if (app.mode === 'race') app.race.update(dt);
  else {
    if (app.mode === 'menu') app.editor.orbit.azimuth += dt * 0.08;        // the menu's backdrop turns slowly
    app.editor.update(dt, clock);
  }
  requestAnimationFrame(frame);
}

/** The project remembers its song; fall back to the built-in demo. Edited default tracks are fetched first, so every song load sees them. */
async function loadStartingSong() {
  await app.account.restore();
  await loadDefaultTracks(app.account);
  await initSongLibrary(app);
  refreshDefaultTrackControls();
  const restored = app.project.songId ? await loadLibrarySong(app, app.project.songId, { applyLayout: false }) : false;
  if (restored) return;
  try { await app.audio.loadDemo(); } catch (e) { console.error('demo render failed', e); }
}

/**
 * Links open as challenges: `#join=<code>` (a friend's time to beat) or `#race=<code>` (a shared builder track).
 * They land on the menu with a banner; nothing is loaded until the player accepts.
 */
function readChallengeFromLink() {
  const room = roomCodeFromHash(location.hash);
  if (room) { app.roomInvite = { code: room }; history.replaceState(null, '', location.pathname + location.search); return; }
  const join = joinCodeFromHash(location.hash), race = codeFromHash(location.hash);
  if (!join && !race) return;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    app.challenge = join ? decodeChallenge(join) : { songId: null, race, host: 'A FRIEND', character: null, timeMs: null };
  } catch (e) {
    toast(`Could not open that link: ${e.message}`, 4000);
  }
}

readChallengeFromLink();
window.addEventListener('hashchange', () => {             // a link opened in a tab that already has the game: no reload, only a new hash
  readChallengeFromLink();
  if (app.mode === 'menu' && !app.menu.online && app.menu.screen) app.menu.show('main');
});
loadStartingSong().then(() => {
  $('loading').classList.add('done');
  app.editor.refresh(true);
  app.menu.open('main');
  requestAnimationFrame(frame);
});

// debug / test hook (used by the browser checks in docs/development/testing.md)
window.__acid = Object.assign(app, { loadLibrarySong: (id, opts) => loadLibrarySong(app, id, opts) });
