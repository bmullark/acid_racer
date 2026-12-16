import { Ship } from '../sim/ship.js';
import { CHARACTERS, DEFAULT_CHARACTER } from '../sim/characters.js';
import { PLAYER_GRID } from './rivals.js';
import { handleRemoteFire } from './weaponEvents.js';

const MIRRORED = ['s', 'x', 'y', 'vs', 'vx', 'vy', 'pitch', 'heading', 'roll', 'spin', 'boostEnv'];   // what the camera needs of the followed ship

/**
 * The online half of a race: other humans appear as remote ships that follow their snapshots, my state
 * goes out about 20 times a second, shots and finishes are relayed, and the countdown runs to the
 * server's shared start instant. `race` is the Race; `session` an OnlineSession (net/session.js).
 *
 * Everyone simulates only their own ship (no input lag); remote ships are drawn, not simulated, and do
 * not collide. A shot applies to *me* only if I am in its reach: victims apply effects to themselves.
 */
export class OnlineRace {
  /** @param {{ spectate?: boolean }} [options] spectate: watch the racers instead of racing (see below) */
  constructor(race, session, { spectate = false } = {}) {
    this.race = race;
    this.session = session;
    this.spectate = spectate;
    this.remotes = new Map();                 // player id -> remote Ship
    this.watchedId = null;                    // spectating: which racer the camera follows
    this.unsubscribe = [
      session.on('finish', (m) => this.remoteFinished(m)),
    ];
    if (spectate) {
      this.unsubscribe.push(session.on('results', () => race.showResults()));
      this.onKey = (e) => { if (e.code === 'ArrowLeft') this.watchNext(-1); else if (e.code === 'ArrowRight') this.watchNext(1); };
      window.addEventListener('keydown', this.onKey);
    } else this.unsubscribe.push(session.on('fire', (m) => handleRemoteFire(race, m, this.remotes.get(m.from))));
  }

  get startAt() { return this.session.startAt; }
  get gridSlot() { return this.session.slots[this.session.you] ?? PLAYER_GRID; }

  /** Create the remote ships (with meshes) for everyone else in the room. */
  spawnRemotes(world) {
    for (const p of this.session.players) {
      if (p.id === this.session.you || p.spectator) continue;
      const c = CHARACTERS[p.character] ?? CHARACTERS[DEFAULT_CHARACTER];
      const ship = new Ship(p.name, { color: c.color, character: p.character });
      ship.remote = true; ship.id = p.id;
      ship.reset(...(this.session.slots[p.id] ?? PLAYER_GRID));
      ship.mesh = world.makeShip(c.color, c.accent, c.look);
      this.remotes.set(p.id, ship);
    }
    this.watchedId = this.remotes.keys().next().value ?? null;
    this.announceWatched();
    return [...this.remotes.values()];
  }

  // ------------------------------------------------------------------ spectating
  // A spectator has no ship of their own. The race keeps a hidden stand-in 'player' that the camera follows;
  // every frame `mirrorWatched` copies the followed racer's (interpolated) state onto it.

  /** The remote ship being followed, or null. */
  get watched() { return this.remotes.get(this.watchedId) ?? null; }

  /** Follow the next (+1) or previous (-1) racer. */
  watchNext(step) {
    const ids = [...this.remotes.keys()];
    if (!ids.length) return;
    this.watchedId = ids[(ids.indexOf(this.watchedId) + step + ids.length) % ids.length];
    this.announceWatched();
  }

  announceWatched() {
    const name = document.getElementById('spec-name');
    if (name) name.textContent = this.watched ? `WATCHING ${this.watched.name}` : 'WAITING FOR RACERS…';
  }

  /** Put the stand-in where the followed racer is. */
  mirrorWatched(stand) {
    const w = this.watched;
    if (!w) return;
    for (const key of MIRRORED) stand[key] = w[key];
    stand.grounded = true;
  }

  /** Seconds the race has been running on the server's clock (0 before GO): how far into the song a late spectator should be. */
  secondsSinceGo() { return Math.max(0, -this.msToGo() / 1000); }

  /** Milliseconds until GO on the server's clock (negative once it has passed). */
  msToGo() { return this.session.startAt - this.session.serverNow(); }

  /** Move every remote ship to where its snapshots say it is. */
  update(tempoScale) {
    for (const [id, ship] of this.remotes) {
      const state = this.session.remoteState(id, tempoScale);
      if (!state) continue;
      Object.assign(ship, { s: state.s, x: state.x, y: state.y, vs: state.vs, vx: state.vx, vy: state.vy, pitch: state.pitch, heading: state.heading, roll: state.roll, spin: state.spin, boostEnv: state.boost });
      ship.drift.on = state.drift > 0;
      ship.drift.tier = Math.max(0, state.drift - 1);
      ship.drift.dir = Math.sign(state.vx) || 1;
      ship.grounded = true;
    }
  }

  /** After each local sim step. */
  afterStep(player) { this.session.sendState(player); }

  onLocalFire(weaponId) { this.session.sendFire(weaponId); }
  onLocalFinish(timeMs) { this.session.sendFinish(timeMs); }

  remoteFinished({ id, ms }) {
    const ship = this.remotes.get(id);
    if (!ship) return;
    ship.finished = true;
    ship.finishTime = ms / 1000;
    this.race.refreshResults();
  }

  dispose() {
    for (const off of this.unsubscribe) off();
    if (this.onKey) window.removeEventListener('keydown', this.onKey);
  }
}
