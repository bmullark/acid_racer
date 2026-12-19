import { $, setHidden } from '../util/dom.js';
import { V0 } from '../sim/constants.js';
import { collideShips } from '../sim/collisions.js';
import { seededRandom } from '../util/math.js';
import { PlayerInput } from './playerInput.js';
import { CameraRig } from './cameraRig.js';
import { Hud } from './hud.js';
import { RaceEffects } from './effects.js';
import { ModerationCues } from './moderationCues.js';
import { handlePlayerEvent } from './playerEvents.js';
import { buildAudioState } from './audioState.js';
import { spawnRivals, spawnPlayer } from './rivals.js';
import { DEFAULT_CHARACTER } from '../sim/characters.js';
import { fireWeapon, fireBolt, hazardTripped, boltEvent } from './weaponEvents.js';
import { BoltMeshes } from '../gfx/boltMeshes.js';
import { WeaponSystem } from '../sim/weaponSystem.js';
import { RhythmSpawner } from '../sim/rhythm.js';
import { RhythmTracker } from './rhythmTracker.js';
import { OnlineRace } from './onlineRace.js';
import { HazardMeshes } from '../gfx/hazardMeshes.js';

const SIM_STEP = 1 / 60;          // fixed sim step; scaled by tempo so tracks play the same at any BPM
const COUNTDOWN_BEATS = 4;        // 3 - 2 - 1 - GO, one number per beat; the music starts on GO
const RESULTS_DELAY = 1.6;        // seconds after crossing the line

/**
 * One race: countdown on the beat, a fixed-step simulation of the player and
 * three AI rivals, and the glue that feeds the result to sound, camera, HUD.
 *
 * state: 'countdown' -> 'racing' -> 'finished'
 * It runs a `setup` = { course, character, league?, from? }: the Course (race/course.js) to race and the
 * character the player drives. `app` is the shared context ({ world, audio }) - see app/context.js.
 */
export class Race {
  constructor(app, { onExit }) {
    this.world = app.world;
    this.audio = app.audio;
    this.setup = null;
    this.online = null;               // an OnlineRace while racing head-to-head (race/onlineRace.js)
    this.onResults = null;            // set by app/raceFlow.js: called with the finishing order when the results show
    this.hud = new Hud();
    this.camera = new CameraRig(this.world);
    this.effects = new RaceEffects(this.world);
    this.moderation = new ModerationCues();
    this.hazardMeshes = new HazardMeshes(this.world.scene);
    this.boltMeshes = new BoltMeshes(this.world.scene);
    this.weapons = new WeaponSystem(undefined);
    $('spec-prev').onclick = () => this.online?.watchNext(-1);
    $('spec-next').onclick = () => this.online?.watchNext(1);
    $('spec-exit').onclick = () => onExit();
    this.input = new PlayerInput({
      onExit,
      onRestart: () => { if (this.canRetry) this.start(); },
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
  /** Start (or restart) a race. With no argument it reruns the last setup. */
  start(setup = this.setup) {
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

    this.state = 'countdown';
    this.countdownStart = audio.ctx.currentTime;
    this.countdownBeat = -1;
    this.time = 0;
    this.finishedAt = null;
    this.results = null;
    this.accumulator = 0;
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
    this.hud.setCockpitOpacity(0);
    this.online?.dispose();
    this.camera.reset();
    this.hazardMeshes.clear();
    this.boltMeshes.clear();
    this.world.warpLevel = 0;
    this.audio.stop();
    this.world.clearShips();
  }

  // ------------------------------------------------------------------ frame
  update(dt) {
    dt = Math.min(dt, 0.05);
    if (this.state === 'countdown') this.updateCountdown();
    if (this.state === 'racing' || this.state === 'finished') this.advanceSim(dt);
    else this.idleOnGrid();

    this.online?.update(this.tempoScale);
    if (this.spectating) this.online.mirrorWatched(this.player);
    this.ships.forEach((s) => this.world.placeShip(s.mesh, s, this.track));
    this.effects.trails(this.ships, this.track, dt);
    this.hazardMeshes.sync(this.weapons.hazards, this.track, this.weapons.def.color);
    this.boltMeshes.sync(this.weapons.bolts, this.track);
    this.updateCamera(dt);
    this.world.warpLevel = this.player.warpLevel;
    this.world.songBeat = this.audio.playing ? this.audio.songBeat() : -99;
    this.audio.update(dt, this.state === 'countdown' ? null : buildAudioState(this.player, this.rivals, this.track, this.state === 'finished'));
    const hudPlayer = this.spectating ? this.online.watched ?? this.player : this.player;
    this.hud.update({
      player: hudPlayer, ships: this.spectating ? this.ships.slice(1) : this.ships, ranking: this.ranking(), track: this.track, time: this.time,
      finished: this.state === 'finished' || (this.spectating && hudPlayer.finished), tempoScale: this.tempoScale, pints: this.spectating ? { count: 0, total: 0 } : this.pints, songName: this.setup.course.name,
      weapon: this.weapons.def, rhythm: this.rhythm.stats,
    });
    this.world.update(dt, this.audio.playing ? this.audio.beatPhase() : 0.5, this.world.camera.position);
    this.world.render();
  }

  updateCamera(dt) {
    this.camera.update(dt, this.player, this.track, this.state !== 'countdown');
    if (this.spectating) { this.hud.setCockpitOpacity(0); return; }
    const hidden = this.camera.cockpit >= 0.8;                    // you are the ship in cockpit view
    this.player.mesh.group.visible = !hidden;
    this.player.mesh.shadow.visible = !hidden;
    this.hud.setCockpitOpacity(Math.min(1, Math.max(0, (this.camera.cockpit - 0.5) * 2)));
  }

  /** Online: 3-2-1 counts down to the server's shared start instant, so everyone leaves together. */
  updateOnlineCountdown() {
    const { audio, hud } = this;
    const beats = this.online.msToGo() / (audio.beatDur * 1000);
    const n = Math.ceil(beats);
    if (n !== this.countdownBeat) {
      this.countdownBeat = n;
      if (n >= 1 && n <= 3) { audio.sfx.blip(660, 0.15, 0.3); hud.setCountdown(String(n)); }
      else if (n > 3) hud.setCountdown('GET READY');
    }
    if (beats <= 0) this.beginRacing();
  }

  /** The lights go green: the song starts and everyone is released. */
  beginRacing() {
    const { audio, hud } = this;
    this.state = 'racing';
    audio.sfx.blip(1320, 0.4, 0.35);
    const late = this.online?.secondsSinceGo() ?? 0;              // a spectator may arrive part-way through the race
    audio.play((audio.song ? audio.song.offset : 0) + late, { loop: true });
    this.time = late;
    this.ships.forEach((s) => { if (!s.remote) s.vs = V0 * 0.55; });
    if (late < 1) hud.flash('GO!', 0.8);
    hud.hideCountdown();
  }

  /** 3-2-1 on the beat; the song kicks in exactly on GO. */
  updateCountdown() {
    if (this.online) { this.updateOnlineCountdown(); return; }
    const { audio, hud } = this;
    const beatDur = audio.beatDur;
    const elapsed = audio.ctx.currentTime - this.countdownStart;
    const beat = Math.floor(elapsed / beatDur);
    if (beat !== this.countdownBeat) {
      this.countdownBeat = beat;
      if (beat < 3) { audio.sfx.blip(660, 0.15, 0.3); hud.setCountdown(String(3 - beat)); }
      else if (beat === 3) { audio.sfx.blip(1320, 0.4, 0.35); hud.setCountdown('GO'); }
    }
    if (elapsed >= beatDur * COUNTDOWN_BEATS - 0.02) this.beginRacing();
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
    this.audio.playOut();                              // the song carries on to its end while the results are up
    this.hud.flash('FINISH!', 3);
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
