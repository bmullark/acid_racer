import { World } from '../gfx/world.js';
import { AudioEngine } from '../audio/engine.js';
import { Project } from '../project.js';
import { Editor } from '../ui/editor.js';
import { Race } from '../race/race.js';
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
 *   mode     'build' | 'race'
 */
export function createApp() {
  const app = { mode: 'build' };
  app.world = new World($('view'));
  app.audio = new AudioEngine();
  app.project = new Project();
  app.editor = new Editor(app);
  app.race = new Race(app, { onExit: () => app.setMode('build') });

  /** Switch between the builder and the race UI. */
  app.setMode = (mode) => {
    app.mode = mode;
    const racing = mode === 'race';
    $('build-ui').classList.toggle('hidden', racing);
    $('race-ui').classList.toggle('hidden', !racing);
    $('view').style.cursor = racing ? 'none' : 'grab';
    app.editor.setActive(!racing);
    if (racing) { app.race.attach(); app.race.start(); }
    else { app.race.detach(); app.race.stop(); app.editor.refresh(true); }
  };

  app.editor.setActive(true);
  return app;
}
