import { TouchControls, isTouchDevice } from '../ui/touchControls.js';
import { fullscreenButton } from '../ui/fullscreen.js';
import { World } from '../gfx/world.js';
import { AudioEngine } from '../audio/engine.js';
import { Project } from '../project.js';
import { Editor } from '../ui/editor.js';
import { Race } from '../race/race.js';
import { courseFromProject } from '../race/course.js';
import { DEFAULT_CHARACTER } from '../sim/characters.js';
import { $ } from '../util/dom.js';

/**
 * The application context: the one object every module receives instead of
 * long argument lists. Plain fields, created once, no globals.
 *
 *   world    three.js scene and renderer
 *   audio    music engine (song, effects, reactive mix)
 *   project  the track being built (pieces, undo, persistence)
 *   editor   builder mode
 *   race     race mode
 *   menu     the landing menu (set by main.js)
 *   radio    the menu's radio (audio/menuRadio.js, set by main.js)
 *   sound    the player's volume settings (app/soundSettings.js, set by main.js)
 *   account  the player's account on the race server (net/account.js, set by main.js)
 *   visit    this visit, for the cookieless visitor numbers (net/visit.js, set by main.js)
 *   roomInvite  a room link that was opened ({ code }), or the room just dropped out of ({ code, dropped }), or null
 *   mode     'menu' | 'build' | 'race'
 *   league   the league in progress, or null (race/league.js)
 *   challenge  a challenge link that was opened, or null (share/challenge.js)
 */
export function createApp() {
  const app = { mode: 'menu', league: null, challenge: null, roomInvite: null, character: DEFAULT_CHARACTER };
  app.world = new World($('view'));
  app.audio = new AudioEngine();
  app.project = new Project();
  app.editor = new Editor(app);
  app.race = new Race(app, { onExit: () => app.exitRace() });
  app.touch = new TouchControls(app.race.input, () => app.exitRace());
  app.touch.mount($('race-ui'));
  const spectateFullscreen = fullscreenButton();
  if (spectateFullscreen) $('spectate-bar').append(spectateFullscreen);

  /** Switch between the menu, the builder and the race UI. */
  app.setMode = (mode) => {
    const was = app.mode;
    app.mode = mode;
    const racing = mode === 'race';
    $('menu').classList.toggle('hidden', mode !== 'menu');
    $('build-ui').classList.toggle('hidden', mode !== 'build');
    $('race-ui').classList.toggle('hidden', !racing);
    $('view').style.cursor = racing ? 'none' : mode === 'build' ? 'grab' : 'default';
    document.body.classList.toggle('building', mode === 'build');
    app.world.resize();
    app.editor.setActive(mode === 'build');
    app.touch.setActive(racing && isTouchDevice() && !app.race.setup?.spectate);
    app.radio?.setOn(mode === 'menu');
    if (racing) { app.race.attach(); app.race.start(); }
    else {
      if (was === 'race') { app.race.detach(); app.race.stop(); }
    }
  };

  /** Race a course as a character: `setup` = { course, character, league?, from? }. */
  app.startRace = (setup) => {
    app.race.setup = setup;
    app.setMode('race');
  };

  /** Race the track in the builder. */
  app.raceBuilderTrack = () => app.startRace({ course: courseFromProject(app.project), character: app.character, from: 'build' });

  /** Leave a race: back to wherever it was started from. */
  app.exitRace = () => {
    const { setup } = app.race;
    if (setup?.online) { app.menu.leaveRoom(); return; }
    if (setup?.from === 'build') app.setMode('build'); else app.menu.open('main');
  };

  app.editor.setActive(false);
  return app;
}
