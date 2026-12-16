import { $, el } from '../../util/dom.js';
import { toast } from '../toast.js';
import { loadSongAssets, libraryEntries } from '../../app/songLibrary.js';
import { courseFromProject, courseFromSong, courseFromShareCode } from '../../race/course.js';
import { League } from '../../race/league.js';
import { CHARACTER_IDS } from '../../sim/characters.js';
import { mainScreen } from './mainScreen.js';
import { trackScreen } from './trackScreen.js';
import { characterScreen } from './characterScreen.js';
import { standingsScreen } from './standingsScreen.js';

const SCREENS = { main: mainScreen, tracks: trackScreen, character: characterScreen, standings: standingsScreen };

/**
 * The landing menu: RACE / BUILD TRACK, then a track (or a league), then a character. Each screen is a
 * small module in this folder that builds DOM from the menu's state and calls back into the menu to move on.
 * The menu never touches the track you are building: it races Courses (race/course.js).
 */
export class Menu {
  constructor(app) {
    this.app = app;
    this.root = $('menu');
    this.pick = { course: null, league: null };
  }

  /** Show the menu on a screen. */
  open(screen = 'main', props) {
    this.app.setMode('menu');
    this.show(screen, props);
  }

  show(screen, props) { this.root.replaceChildren(SCREENS[screen](this, props)); }

  /** A course the menu can race for a library song id (loads its audio) or 'builder'. */
  async courseFor(id) {
    if (id === 'builder') return courseFromProject(this.app.project);
    const loaded = await loadSongAssets(this.app, id);
    if (!loaded) throw new Error('that track is not in the library');
    return courseFromSong(loaded.entry, loaded.meta, loaded.events);
  }

  /** The course a challenge link names: a library song by id, or a builder track from its share code (with its song if we have it). */
  async courseForChallenge(challenge) {
    if (challenge.songId) return this.courseFor(challenge.songId);
    const course = courseFromShareCode(challenge.race);
    const known = course.songId && libraryEntries().some((e) => e.id === course.songId);
    if (known) {
      const loaded = await loadSongAssets(this.app, course.songId);
      course.events = loaded.events;
      course.cues = loaded.meta.cues || [];
    } else if (!this.app.audio.song) await this.app.audio.loadDemo();
    return course;
  }

  /** Library tracks, shortest first (the order a league is raced in). */
  tracksByLength() {
    return libraryEntries().map((e) => e).sort((a, b) => (a.beats ?? 0) - (b.beats ?? 0));
  }

  async withLoading(label, work) {
    toast(`LOADING ${label}…`, 20000);
    try { const result = await work(); toast('READY', 600); return result; }
    catch (e) { console.error(e); toast(`COULD NOT LOAD: ${e.message}`, 4000); return null; }
  }

  /** Pick a single track, then choose a character. */
  async chooseTrack(id, label) {
    const course = await this.withLoading(label, () => this.courseFor(id));
    if (!course) return;
    this.pick = { course, league: null };
    this.app.league = null;
    this.app.challenge = null;                 // picking your own track leaves any challenge behind
    this.previewCourse(course);
    this.show('character');
  }

  /** Start a league over the given library ids; the first track loads now. */
  async startLeague(ids, label) {
    const course = await this.withLoading(label, () => this.courseFor(ids[0]));
    if (!course) return;
    this.app.league = new League(ids, CHARACTER_IDS);
    this.app.challenge = null;
    this.pick = { course, league: this.app.league };
    this.previewCourse(course);
    this.show('character');
  }

  /** League: load and race the next track with the same character. */
  async nextLeagueRace() {
    const league = this.app.league;
    const course = await this.withLoading('NEXT TRACK', () => this.courseFor(league.courseId));
    if (!course) return;
    this.pick = { course, league };
    this.app.startRace({ course, character: this.app.character, league });
  }

  /** Open a challenge link: load its track and go to the character screen. */
  async acceptChallenge() {
    const challenge = this.app.challenge;
    const course = await this.withLoading('CHALLENGE', () => this.courseForChallenge(challenge));
    if (!course) return;
    this.pick = { course, league: null };
    this.app.league = null;
    this.previewCourse(course);
    this.show('character');
  }

  /** Show a course's track (in its world) behind the menu. */
  previewCourse(course) {
    const { world, editor } = this.app;
    const track = course.track();
    world.setTheme(course.theme);
    world.setTrack(track);
    editor.orbit.frameTrack(track);
    editor.orbit.distance *= 0.8;
  }

  /** Begin the race for the current pick. */
  startPickedRace(character) {
    this.app.character = character;
    this.app.startRace({ course: this.pick.course, character, league: this.pick.league });
  }

  /** Small helper for screens. */
  button(label, onClick, cls = '') {
    return el('button', { class: `menu-btn ${cls}`, onclick: onClick }, label);
  }
}
