import { $, setHidden } from '../util/dom.js';
import { collideShips } from '../sim/collisions.js';
import { seededRandom } from '../util/math.js';
import { PlayerInput } from './playerInput.js';
import { CameraRig } from './cameraRig.js';
import { Hud } from './hud.js';
import { IMPORTANT } from './hudMessage.js';
import { RaceEffects } from './effects.js';
import { ModerationCues } from './moderationCues.js';
import { handlePlayerEvent } from './playerEvents.js';
import { buildAudioState } from './audioState.js';
import { spawnRivals, spawnPlayer } from './rivals.js';
import { DEFAULT_CHARACTER } from '../sim/characters.js';
import { smashBurst, fireWeapon, fireBolt, hazardTripped, boltEvent } from './weaponEvents.js';
import { BoltMeshes } from '../gfx/boltMeshes.js';
import { BarrierGlow } from '../gfx/barrierGlow.js';
import { WeaponSystem } from '../sim/weaponSystem.js';
import { RhythmSpawner } from '../sim/rhythm.js';
import { RhythmTracker } from './rhythmTracker.js';
import { OnlineRace } from './onlineRace.js';
import { HazardMeshes } from '../gfx/hazardMeshes.js';
import { Flyover } from './flyover.js';
import { songPull } from '../sim/tempo.js';
import { beginStart, updateStart } from './raceStart.js';

const SIM_STEP = 1 / 60;          // fixed sim step; scaled by tempo so tracks play the same at any BPM
const RESULTS_DELAY = 1.6;        // seconds after crossing the line
const OUTRO_SLACK = 8;            // beats: finish further than this before the song's outro (or after it went round) and the music skips to the outro

/**
 * One race: an aerial intro and a countdown on the beat (raceStart.js), a fixed-step simulation of the player and
 * three AI rivals, and the glue that feeds the result to sound, camera, HUD.
 *
 * state: 'intro' -> 'countdown' -> 'racing' -> 'finished'
 * It runs a `setup` = { course, character, league?, from? }: the Course (race/course.js) to race and the
 * character the player drives. `app` is the shared context ({ world, audio }) - see app/context.js.
 */
export class Race {
  constructor(app, { onExit }) {
    this.world = app.world;
    this.audio = app.audio;
    this.setup = null;
    this.online = null;               // an OnlineRace while racing head-to-head (race/onlineRace.js)
    this.onStart = null;              // set by app/raceFlow.js: called with the setup as each race (or retry) begins
    this.onResults = null;            // set by app/raceFlow.js: called with the finishing order when the results show
    this.hud = new Hud();
    this.camera = new CameraRig(this.world);
    this.flyover = new Flyover(this.world);
    this.effects = new RaceEffects(this.world);
    this.moderation = new ModerationCues();
    this.hazardMeshes = new HazardMeshes(this.world.scene);
    this.boltMeshes = new BoltMeshes(this.world.scene);
    this.barrierGlow = new BarrierGlow(this.world.scene);
    this.weapons = new WeaponSystem(undefined);
    $('spec-prev').onclick = () => this.online?.watchNext(-1);
    $('spec-next').onclick = () => this.online?.watchNext(1);
    $('spec-exit').onclick = () => onExit();
    this.input = new PlayerInput({
      onExit,
      onRestart: () => { if (this.canRetry) this.restart(); },
      isAirborne: () => !!this.player && !this.player.grounded,
    });
  }

  attach() { this.input.attach(); }
  detach() { this.input.detach(); setHidden($('spectate-bar'), true); }

  /** R retries only from the results card, and not in a league (its points are banked) or online. */
  get canRetry() { return !!this.results && !this.online && !this.setup?.league; }

  /** Real seconds -> sim seconds. */
  get tempoScale() { return this.audio.bpm / 120; }

  // ------------------------------------------------------------------ lifecycle
  /** A retry of the same race: straight to the countdown, you have just seen the circuit. */
  restart() { this.start(this.setup, { intro: false }); }

  /** Start a race. With no argument it reruns the last setup (with the intro). */
  start(setup = this.setup, { intro = true } = {}) {
    this.setup = setup;
    const { course } = setup;
    this.online?.dispose();
    this.spectating = !!(setup.online && setup.spectate);
    this.online = setup.online ? new OnlineRace(this, setup.online, { spectate: this.spectating }) : null;
    setHidden($('spectate-bar'), !this.spectating);
    const { audio, world } = this;
    audio.ensure();
    audio.stop();
    this.track = course.track();
    world.setTheme(course.theme);
    world.setTrack(this.track);
    this.weapons = new WeaponSystem(course.weapon);
    this.hazardMeshes.clear();
    this.boltMeshes.clear();
    this.barrierGlow.clear();
    this.rhythm = new RhythmTracker(new RhythmSpawner(course.events), world);
    world.setSelected(-1);
    world.setCursor(null);
    world.clearShips();

    this.spawnShips();
    this.input.reset();
    this.camera.reset();
    this.hud.reset(audio.song);
    this.moderation.reset(audio.song);
    this.pints = { count: 0, active: false, total: this.track.pickups.filter((q) => q.kind === 'pint').length };

    this.time = 0;
    this.finishedAt = null;
    this.results = null;
    this.accumulator = 0;
    if (this.onStart) this.onStart(setup);
    beginStart(this, { intro });
  }

  spawnShips() {
    const { world, track } = this;
    const character = this.setup.character || DEFAULT_CHARACTER;
    this.player = spawnPlayer(world, character);
    world.collected = this.player.got;
    if (this.spectating) {                                        // the 'player' is only the camera's stand-in for the racer being watched
      this.rivals = this.online.spawnRemotes(world).map((ship) => ({ ship }));
      this.player.mesh.group.visible = false;
      this.player.mesh.shadow.visible = false;
    } else if (this.online) {                                     // other humans, not AI
      this.player.reset(...this.online.gridSlot);
      this.player.name = this.online.session.playerName(this.online.session.you);
      this.rivals = this.online.spawnRemotes(world).map((ship) => ({ ship }));
    } else this.rivals = spawnRivals(world, character, seededRandom(42));
    this.ships = [this.player, ...this.rivals.map((d) => d.ship)];
    this.ships.forEach((s) => world.placeShip(s.mesh, s, track));
  }

  stop() {
    this.flyover.stop();
    this.hud.setCockpitOpacity(0);
    this.online?.dispose();
    this.camera.reset();
    this.hazardMeshes.clear();
    this.boltMeshes.clear();
    this.barrierGlow.clear();
    this.world.warpLevel = 0;
    this.audio.stop();
    this.world.clearShips();
  }

  // ------------------------------------------------------------------ frame
  update(dt) {
    dt = Math.min(dt, 0.05);
    updateStart(this);
    if (this.state === 'racing' || this.state === 'finished') this.advanceSim(dt);
    else this.idleOnGrid();

    this.online?.update(this.tempoScale);
    if (this.spectating) this.online.mirrorWatched(this.player);
    this.ships.forEach((s) => this.world.placeShip(s.mesh, s, this.track));
    this.effects.trails(this.ships, this.track, dt);
    this.barrierGlow.update(this.ships, this.track, dt);
    this.hazardMeshes.sync(this.weapons.hazards, this.track, this.weapons.def.color);
    this.boltMeshes.sync(this.weapons.bolts, this.track);
    this.updateCamera(dt);
    this.world.warpLevel = this.player.warpLevel;
    this.world.songBeat = this.audio.playing ? this.audio.songBeat() : -99;
    this.audio.update(dt, this.state === 'countdown' || this.state === 'intro' ? null : buildAudioState(this.player, this.rivals, this.track, this.state === 'finished'));
    const hudPlayer = this.spectating ? this.online.watched ?? this.player : this.player;
    this.hud.update({
      dt, player: hudPlayer, ships: this.spectating ? this.ships.slice(1) : this.ships, ranking: this.ranking(), track: this.track, time: this.time,
      finished: this.state === 'finished' || (this.spectating && hudPlayer.finished), tempoScale: this.tempoScale, pints: this.spectating ? { count: 0, total: 0 } : this.pints, songName: this.setup.course.name,
      weapon: this.weapons.def, rhythm: this.rhythm.stats,
    });
    this.world.update(dt, this.audio.playing ? this.audio.beatPhase() : 0.5, this.world.camera.position);
    this.world.render();
  }

  updateCamera(dt) {
    this.camera.update(dt, this.player, this.track, this.state === 'racing' || this.state === 'finished');
    if (this.flyover.active) this.flyover.update(dt);
    if (this.spectating) { this.hud.setCockpitOpacity(0); return; }
    const hidden = this.camera.cockpit >= 0.8;                    // you are the ship in cockpit view
    this.player.mesh.group.visible = !hidden;
    this.player.mesh.shadow.visible = !hidden;
    this.hud.setCockpitOpacity(Math.min(1, Math.max(0, (this.camera.cockpit - 0.5) * 2)));
  }

  /** Ships sit on the grid with a gentle idle. */
  idleOnGrid() {
    for (const s of this.ships) {
      if (s.remote) continue;
      s.step(0.0001, { steer: 0, speedMul: 0, trick: false }, this.track);
      s.vs = 0;
      s.events.length = 0;
    }
  }

  advanceSim(dt) {
    this.time += dt;
    this.accumulator += dt * this.tempoScale;
    let guard = 0;
    while (this.accumulator >= SIM_STEP && guard++ < 8) { this.accumulator -= SIM_STEP; this.simStep(SIM_STEP); }
  }

  simStep(dt) {
    const { track, player } = this;
    if (this.moderation.crossed(this.audio) && this.pints.active) this.endPintBoost();
    this.rhythm.update(this.audio.songBeat(), player, track);
    if (this.spectating) return;                                  // watchers only watch: no input, no weapons, no collisions

    for (const driver of this.rivals) if (driver.control) driver.ship.step(dt, driver.control(track, player.s, dt, this.time), track);
    const finished = this.state === 'finished';
    const input = finished ? { steer: 0, speedMul: 0.3, trick: false } : this.input.read();
    if (!finished && this.audio.playing) input.speedMul *= songPull(player.s, this.audio.songBeat());     // keeps the track in step with the song
    if (input.fire) fireWeapon(this);
    if (input.bolt) fireBolt(this);
    player.step(dt, input, track);
    this.online?.afterStep(player);
    if (!this.online) for (let i = 0; i < this.ships.length; i++) for (let j = i + 1; j < this.ships.length; j++) collideShips(this.ships[i], this.ships[j], dt);
    for (const caught of this.weapons.update(dt, this.ships)) hazardTripped(caught, this);
    for (const e of this.weapons.updateBolts(dt, this.online ? [player] : this.ships, track)) boltEvent(e, this);     // online, victims apply a shot to themselves

    for (const ship of this.ships) {
      for (const e of ship.events) {
        if (ship === player && e.type === 'pickup') this.rhythm.collected(e.pickup);
        if (ship === player) handlePlayerEvent(e, this);
        else if (e.type === 'smash') smashBurst(e.obstacle, this);
        else if (e.type === 'slowed') this.effects.puff(ship, track, 8);
        if (e.type === 'finish') this.onFinish(ship);
      }
      ship.events.length = 0;
    }
    if (finished && !this.results && this.time - this.finishedAt > RESULTS_DELAY) this.showResults();
  }

  /** Online: another racer finished after the results were up, so redraw them. */
  refreshResults() {
    if (!this.results) return;
    this.results = this.ranking();
    this.hud.showResults(this.results);
    if (this.onResults) this.onResults(this.results, this.player);
  }

  /** The song says "in moderation": the pint boost is over. */
  endPintBoost() {
    this.pints.active = false;
    this.player.pintHold = 0;
    this.player.boostEnv = Math.min(this.player.boostEnv, 0.1);
    this.hud.flash('…IN MODERATION', 1.4);
  }

  onFinish(ship) {
    ship.finishTime = this.time;
    if (ship !== this.player) return;
    this.online?.onLocalFinish(Math.round(this.time * 1000));
    this.state = 'finished';
    this.finishedAt = this.time;
    this.audio.sfx.finishFanfare();
    this.playOutro();
    this.hud.flash('FINISH!', 3, IMPORTANT);
  }

  /** The outro goes with the finish line: an early finisher (or one whose song went round) is crossfaded to it, then the song plays out under the results. */
  playOutro() {
    const { audio } = this, song = audio.song, finish = song?.finishBeat;
    const outroBeats = finish ? (song.duration - song.offset) / audio.beatDur - finish : 0;      // a song raced to its end has none to skip to
    if (outroBeats >= OUTRO_SLACK && audio.playing && audio.songBeat() < finish - OUTRO_SLACK) audio.skipTo(finish);
    audio.playOut();
  }

  ranking() {
    return this.ships.filter((s) => !(this.spectating && s === this.player)).sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.s - a.s;
    });
  }

  showResults() {
    this.results = this.ranking();
    this.hud.showResults(this.results);
    if (this.onResults) this.onResults(this.results, this.player);
  }
}
