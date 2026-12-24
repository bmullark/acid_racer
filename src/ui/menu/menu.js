import { $, el } from '../../util/dom.js';
import { toast } from '../toast.js';
import { loadSongAssets, libraryEntries } from '../../app/songLibrary.js';
import { courseFromProject, courseFromSong, courseFromShareCode, courseShareCode } from '../../race/course.js';
import { League } from '../../race/league.js';
import { CHARACTER_IDS } from '../../sim/characters.js';
import { mainScreen } from './mainScreen.js';
import { trackScreen } from './trackScreen.js';
import { characterScreen } from './characterScreen.js';
import { standingsScreen } from './standingsScreen.js';
import { musicScreen } from './musicScreen.js';
import { raceScreen } from './raceScreen.js';
import { soundScreen } from './soundScreen.js';
import { accountScreen, loginScreen, signupScreen } from './accountScreen.js';
import { onlineScreen, joinScreen, lobbyScreen } from './onlineScreens.js';
import { ChatPanel } from './chatPanel.js';
import { OnlineSession } from '../../net/session.js';
import { raceServerUrl } from '../../net/serverUrl.js';
import { getPlayerName } from './playerName.js';
import { privacyScreen } from './privacyScreen.js';
import { statsScreen } from './statsScreen.js';

const SCREENS = { main: mainScreen, race: raceScreen, tracks: trackScreen, character: characterScreen, standings: standingsScreen, music: musicScreen, sound: soundScreen, account: accountScreen, login: loginScreen, signup: signupScreen, online: onlineScreen, join: joinScreen, lobby: lobbyScreen, privacy: privacyScreen, stats: statsScreen };

/**
 * The landing menu: RACE / BUILD TRACK, then a track (or a league), then a character. Each screen is a
 * small module in this folder that builds DOM from the menu's state and calls back into the menu to move on.
 * The menu never touches the track you are building: it races Courses (race/course.js).
 */
export class Menu {
  constructor(app) {
    this.app = app;
    this.root = $('menu');
    this.pick = { course: null, league: null, online: null };
    this.online = null;                // the OnlineSession while in a room
    this.courseKey = null;             // which course the room has told us to load
  }

  /** Show the menu on a screen. */
  open(screen = 'main', props) {
    this.app.setMode('menu');
    this.show(screen, props);
  }

  show(screen, props) { this.screen = screen; this.root.replaceChildren(SCREENS[screen](this, props)); }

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

  // ------------------------------------------------------------------ online
  /** Open a room on a library track (or the builder's): pick a racer next. */
  async chooseOnlineTrack(id, label) {
    const course = await this.withLoading(label, () => this.courseFor(id));
    if (!course) return;
    this.pick = { course, league: null, online: 'create' };
    this.courseKey = JSON.stringify(this.courseSpec(course));
    this.previewCourse(course);
    this.show('character');
  }

  /** Open a room that races a league over library ids: pick a racer next. */
  async chooseOnlineLeague(ids, label) {
    const course = await this.withLoading(label, () => this.courseFor(ids[0]));
    if (!course) return;
    this.pick = { course, league: null, online: 'create', leagueSongs: ids };
    this.courseKey = JSON.stringify(this.courseSpec(course));
    this.previewCourse(course);
    this.show('character');
  }

  /** In a room, the host picks the next track (in the lobby or after the results): everyone goes to the lobby to load it. */
  async changeRoomTrack(id, label) {
    const course = await this.withLoading(label, () => this.courseFor(id));
    if (!course || !this.online) return;
    this.useRoomCourse(course);
    this.online.setCourse(this.courseSpec(course));
  }

  /** In a room, the host starts a league over library ids. */
  async changeRoomLeague(ids, label) {
    const course = await this.withLoading(label, () => this.courseFor(ids[0]));
    if (!course || !this.online) return;
    this.useRoomCourse(course);
    this.online.startLeague(ids);
  }

  useRoomCourse(course) {
    this.pick.course = course;
    this.courseKey = JSON.stringify(this.courseSpec(course));
    this.previewCourse(course);
    this.show('lobby');
  }

  /** Joining by code: pick a racer first, the track arrives with the room. */
  startJoin(code) {
    this.pick = { course: null, league: null, online: 'join', roomCode: code };
    this.show('character');
  }

  /** The public lobby: pick a racer first, the server finds a room and the track arrives with it. */
  startQuick() {
    this.pick = { course: null, league: null, online: 'quick' };
    this.show('character');
  }

  /** What the server needs to know about a course: a library id or a share code. */
  courseSpec(course) { return course.id === 'builder' ? { race: courseShareCode(course) } : { songId: course.id }; }

  /** Connect, then create or join the room as `character`. */
  async connectOnline(character) {
    this.app.character = character;
    const session = new OnlineSession();
    try { await session.open(raceServerUrl()); }
    catch (e) { toast('COULD NOT REACH THE RACE SERVER (start it with: npm run server)', 5000); return; }
    this.online = session;
    this.chat = new ChatPanel(session);
    session.on('room', (m) => this.onRoom(m));
    session.on('start', () => this.onOnlineStart());
    session.on('error', (m) => toast(m.message.toUpperCase(), 4000));
    session.on('closed', () => this.onDropped(session));
    const name = getPlayerName();
    if (this.pick.online === 'quick') session.quick({ name, character, songs: libraryEntries().map((e) => e.id) });
    else if (this.pick.online === 'create') session.create({ name, character, course: this.courseSpec(this.pick.course), league: this.pick.leagueSongs });
    else session.join({ room: this.pick.roomCode, name, character });
  }

  /**
   * The room changed: redraw the lobby, and load the host's track if it is new to us.
   * Someone who joined while a race was on is a spectator: they get the lobby with WATCH / WAIT choices
   * (and the track is loaded for them too, so watching is one tap away).
   */
  async onRoom(message) {
    const me = message.players.find((p) => p.id === message.you);
    const spectator = !!me?.spectator;
    const underway = message.phase === 'countdown' || message.phase === 'racing';
    if (this.app.mode === 'race' && message.phase !== 'lobby') return;
    const choosing = this.app.mode === 'menu' && this.screen === 'tracks' && message.you === message.hostId;     // the host is picking the next track: leave them there
    if (!choosing && (message.phase === 'lobby' || message.phase === 'done' || (spectator && underway))) { if (this.app.mode !== 'menu') this.open('lobby'); else this.show('lobby'); }
    if (message.phase !== 'lobby' && !spectator) return;
    const key = JSON.stringify(message.course);
    const ready = () => { if (message.phase === 'lobby' && !spectator && me && !me.ready) this.online.setReady(true); };
    if (key === this.courseKey && this.pick.course) { ready(); return; }
    this.courseKey = key;
    const course = await this.withLoading('THE ROOM\'S TRACK', () => this.courseForChallenge({ songId: message.course?.songId ?? null, race: message.course?.race ?? null }));
    if (!course) return;
    this.pick.course = course;
    this.previewCourse(course);
    if (message.phase === 'lobby' && !spectator) this.online.setReady(true);
    this.show('lobby');
  }

  /** The host started: everyone racing takes the grid, released at the same instant. (A spectator is only replayed this message.) */
  onOnlineStart() {
    if (this.online.isSpectator) return;
    this.app.startRace({ course: this.pick.course, character: this.app.character, online: this.online, from: 'online' });
  }

  /** A spectator chooses to watch the race that is on. */
  watchRace() {
    if (!this.pick.course || !this.online) return;
    this.app.startRace({ course: this.pick.course, character: this.app.character, online: this.online, from: 'online', spectate: true });
  }

  /** The connection went (a locked phone, a tunnel). A private room keeps its code, so offer the way back in. */
  onDropped(session) {
    if (this.online !== session) return;
    this.online = null;
    this.chat?.dispose();
    this.chat = null;
    if (session.code && !session.isPublic) this.app.roomInvite = { code: session.code, dropped: true };
    toast('DISCONNECTED FROM THE ROOM', 4000);
    if (this.app.mode !== 'build') this.open('main');
  }

  leaveRoom() {
    this.online?.leave();
    this.online = null;
    this.chat?.dispose();
    this.chat = null;
    this.open('main');
  }

  /** Pick a single track, then choose a character. */
  async chooseTrack(id, label) {
    const course = await this.withLoading(label, () => this.courseFor(id));
    if (!course) return;
    this.pick = { course, league: null, online: null };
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
    this.pick = { course, league: this.app.league, online: null };
    this.previewCourse(course);
    this.show('character');
  }

  /** League: load and race the next track with the same character. */
  async nextLeagueRace() {
    const league = this.app.league;
    const course = await this.withLoading('NEXT TRACK', () => this.courseFor(league.courseId));
    if (!course) return;
    this.pick = { course, league, online: null };
    this.app.startRace({ course, character: this.app.character, league });
  }

  /** Open a challenge link: load its track and go to the character screen. */
  async acceptChallenge() {
    const challenge = this.app.challenge;
    const course = await this.withLoading('CHALLENGE', () => this.courseForChallenge(challenge));
    if (!course) return;
    this.pick = { course, league: null, online: null };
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
