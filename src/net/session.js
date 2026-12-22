import { NetClient } from './netClient.js';
import { SnapshotBuffer, INTERP_DELAY_MS } from './snapshotBuffer.js';
import { STATE_MIN_INTERVAL_MS, CHAT_HISTORY } from './protocol.js';

/**
 * One player's connection to a live room: the room's state as the server last described it, a snapshot
 * buffer for every other racer, and the few things the game sends (my state, my shot, my finish).
 * The UI and the race subscribe with `on`; the network details stay in NetClient.
 *
 * Events: room, start, finish, fire, results, chat, error, closed.
 */
export class OnlineSession {
  constructor(net = new NetClient()) {
    this.net = net;
    this.room = null;              // the last 'room' message: { code, you, hostId, course, phase, players }
    this.startAt = 0;              // server ms of GO (from 'start')
    this.slots = {};               // player id -> [s, x] grid slot
    this.buffers = new Map();      // other players' recent states
    this.lastSent = 0;
    this.chatLog = [];             // chat lines so far: [{ id, name, text, at }]
    for (const type of ['room', 'start', 'finish', 'fire', 'results', 'chat', 'error', 'closed']) this.net.on(type, (m) => this.receive(type, m));
    this.net.on('snap', (m) => this.receiveSnapshot(m));
    this.listeners = new Map();
  }

  on(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, new Set()); this.listeners.get(type).add(fn); return () => this.listeners.get(type).delete(fn); }
  emit(type, message) { for (const fn of this.listeners.get(type) || []) fn(message); }

  // ------------------------------------------------------------------ state
  get you() { return this.room?.you ?? null; }
  get code() { return this.room?.code ?? null; }
  get isHost() { return !!this.room && this.room.hostId === this.room.you; }
  get players() { return this.room?.players ?? []; }
  /** Joined after the lobby closed: watching until the next one. */
  get isSpectator() { return !!this.players.find((p) => p.id === this.you)?.spectator; }
  /** A public lobby: it starts itself and has no host's controls and no chat. */
  get isPublic() { return !!this.room?.public; }
  get phase() { return this.room?.phase ?? 'lobby'; }
  playerName(id) { return this.players.find((p) => p.id === id)?.name ?? 'RACER'; }
  serverNow() { return this.net.serverNow(); }

  receive(type, message) {
    if (type === 'room') this.room = message;
    else if (type === 'chat') this.chatLog = this.chatLog.concat(message.messages).slice(-CHAT_HISTORY);
    else if (type === 'start') { this.startAt = message.startAt; this.slots = message.slots; this.buffers.clear(); }
    this.emit(type, message);
  }

  receiveSnapshot(message) {
    for (const p of message.players) {
      if (p.id === this.you) continue;
      if (!this.buffers.has(p.id)) this.buffers.set(p.id, new SnapshotBuffer());
      this.buffers.get(p.id).push(p.at, p);
    }
  }

  /** Where another racer is drawn now (server time minus the interpolation delay), or null. */
  remoteState(id, tempoScale = 1) {
    return this.buffers.get(id)?.sample(this.serverNow() - INTERP_DELAY_MS, tempoScale) ?? null;
  }

  // ------------------------------------------------------------------ actions
  async open(url) { await this.net.connect(url); }
  /** Open a private room on `course`; `league` (library ids) makes it a league from its first race. */
  create({ name, character, course, league }) { this.net.send({ t: 'create', name, character, course, ...(league ? { league } : {}) }); }
  /** The public lobby: the server finds (or opens) a public room; `songs` are the library ids this player can race. */
  quick({ name, character, songs }) { this.net.send({ t: 'quick', name, character, songs }); }
  join({ room, name, character }) { this.net.send({ t: 'join', room, name, character }); }
  setReady(ready) { this.net.send({ t: 'ready', ready }); }
  setCourse(course) { this.net.send({ t: 'course', course }); }
  startLeague(songs) { this.net.send({ t: 'league', songs }); }
  startRace() { this.net.send({ t: 'start' }); }
  sendChat(text) { if (String(text).trim()) this.net.send({ t: 'chat', text }); }
  rematch() { this.net.send({ t: 'rematch' }); }
  leave() { this.net.send({ t: 'leave' }); this.net.close(); }

  /** Send my ship's state (at most every STATE_MIN_INTERVAL_MS). */
  sendState(ship, now = performance.now()) {
    if (now - this.lastSent < STATE_MIN_INTERVAL_MS) return;
    this.lastSent = now;
    this.net.send({
      t: 'state', s: ship.s, x: ship.x, y: ship.y, vs: ship.vs, vx: ship.vx, vy: ship.vy,
      pitch: ship.pitch, heading: ship.heading, roll: ship.roll, spin: ship.spin,
      boost: Math.min(2, ship.boostEnv), drift: ship.drift.on ? ship.drift.tier + 1 : 0,
    });
  }

  sendFire(weapon) { this.net.send({ t: 'fire', weapon }); }
  sendFinish(ms) { this.net.send({ t: 'finish', ms }); }
}
