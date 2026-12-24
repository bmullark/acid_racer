import {
  MAX_PLAYERS, MAX_SPECTATORS, COUNTDOWN_MS, FINISH_GRACE_MS, STATE_MIN_INTERVAL_MS, MAX_SPEED, MIN_RACE_MS, FIRE_COOLDOWN_MS,
  GRID_SLOTS, cleanState, cleanPlayerName, cleanChatText, CHAT_MIN_INTERVAL_MS, CHAT_HISTORY,
  PUBLIC_START_DELAY_MS, PUBLIC_REMATCH_MS,
} from '../src/net/protocol.js';
import { CHARACTER_IDS } from '../src/sim/characters.js';
import { SHOT_IDS } from '../src/sim/weapons.js';
import { RoomLeague, cleanLeagueSongs } from './roomLeague.js';

/**
 * One live race room. Pure logic: it never touches a socket. The transport (server/wsServer.mjs, later a
 * Durable Object) gives it a `send(playerId, message)` function and the current time, and calls its methods.
 *
 * The model (docs/architecture/online.md): every client simulates its own ship; the room relays ship states,
 * fixes the shared start instant, relays weapon shots (each victim applies them to themselves) and collects
 * finish times. The room trusts nobody's position blindly: states are clamped, rate-limited and speed-checked.
 *
 * phase: 'lobby' -> 'countdown' -> 'racing' -> 'done'
 *
 * A *public* room (the quick-match lobby) has no host's controls: it starts by itself once two racers are
 * ready, picks its own track from `pool`, goes back to the lobby on a fresh track after each race, and has no chat.
 *
 * A private room's host picks the track, or a league (server/roomLeague.js), in the lobby or after the results,
 * so a group keeps racing in one room.
 */
export class Room {
  /**
   * @param {string} code
   * @param {{ send: (id: string, message: object) => void, isPublic?: boolean, pool?: { songId: string }[], random?: () => number }} io
   */
  constructor(code, { send, isPublic = false, pool = [], random = Math.random }) {
    this.code = code;
    this.send = send;
    this.isPublic = isPublic;
    this.pool = pool;                   // public rooms: the courses they may pick from
    this.random = random;
    this.autoStartAt = 0;               // public rooms: server ms the lobby will start itself (0 = not counting)
    this.doneAt = 0;                    // public rooms: when the results were called
    this.lastTick = 0;                  // the time of the latest tick (public rooms)
    this.players = new Map();           // id -> { id, name, character, ready, state, stateAt, lastFire, finished, ms }
    this.hostId = null;
    this.course = null;
    this.phase = 'lobby';
    this.startAt = 0;
    this.firstFinishAt = 0;
    this.lastStart = null;              // the last 'start' message, replayed to spectators who join mid-race
    this.chatLog = [];                  // the last CHAT_HISTORY lines, for people who join later
    this.league = null;                 // private rooms: the RoomLeague being raced, if any
  }

  get size() { return this.players.size; }
  /** The people actually racing (everyone but the spectators). */
  get racers() { return [...this.players.values()].filter((p) => !p.spectator); }
  get isEmpty() { return this.players.size === 0; }
  /** Between races: where the host may change what is raced next. */
  get between() { return this.phase === 'lobby' || this.phase === 'done'; }

  /** Broadcast to everyone (or everyone but `except`). */
  broadcast(message, except = null) { for (const id of this.players.keys()) if (id !== except) this.send(id, message); }

  roomMessage(forId) {
    return {
      t: 'room', code: this.code, you: forId, hostId: this.hostId, course: this.course, phase: this.phase, public: this.isPublic, startsAt: this.autoStartAt, league: this.league?.summary() ?? null,
      players: [...this.players.values()].map((p) => ({ id: p.id, name: p.name, character: p.character, ready: p.ready, finished: p.finished, ms: p.ms, spectator: !!p.spectator })),
    };
  }

  /** Tell everyone the room changed. */
  announce() { for (const id of this.players.keys()) this.send(id, this.roomMessage(id)); }

  // ------------------------------------------------------------------ joining and leaving
  /** Join a room. Once the race is under way (or over) a newcomer is a spectator until the next lobby. */
  join(id, { name, character }, course = null) {
    if (this.players.has(id)) return { ok: true };
    const spectator = this.phase !== 'lobby';
    if (spectator ? this.players.size - this.racers.length >= MAX_SPECTATORS : this.racers.length >= MAX_PLAYERS) return { ok: false, error: 'room is full' };
    if (!this.hostId) { this.hostId = id; if (course) this.course = course; }
    this.players.set(id, { id, name: cleanPlayerName(name), character: CHARACTER_IDS.includes(character) ? character : CHARACTER_IDS[0], ready: false, spectator, state: null, stateAt: 0, lastFire: 0, lastChat: 0, finished: false, ms: null });
    this.announce();
    if (spectator && this.lastStart && this.phase !== 'done') this.send(id, this.lastStart);
    if (this.chatLog.length) this.send(id, { t: 'chat', messages: this.chatLog });
    return { ok: true };
  }

  leave(id) {
    if (!this.players.delete(id)) return;
    if (this.hostId === id) this.hostId = (this.racers[0] ?? [...this.players.values()][0])?.id ?? null;     // the next racer hosts
    this.announce();
    if (this.phase === 'racing') this.checkDone();
  }

  // ------------------------------------------------------------------ lobby
  setReady(id, ready) {
    const p = this.players.get(id);
    if (!p || p.spectator || this.phase !== 'lobby') return;
    p.ready = !!ready;
    this.announce();
  }

  /** Host picks a single track. After the results it takes everyone back to the lobby; it ends any league. */
  setCourse(id, course) {
    if (this.isPublic || id !== this.hostId || !this.between || !validCourse(course)) return;
    this.league = null;
    this.course = course;
    this.reset();                                                    // everyone has to load the new track
  }

  /** Host starts a league over library ids: the first one is raced next. */
  startLeague(id, songs) {
    if (this.isPublic || id !== this.hostId || !this.between || !this.useLeague(songs)) return false;
    this.reset();
    return true;
  }

  /** Put the room on a new league, at its first track. False when the list cannot be raced. */
  useLeague(songs) {
    const clean = cleanLeagueSongs(songs);
    if (!clean) return false;
    this.league = new RoomLeague(clean);
    this.course = this.league.course;
    return true;
  }

  /** Host starts the countdown. Needs two players, a course, and everyone ready. */
  start(id, now) {
    if (this.isPublic) return { ok: false, error: 'a public lobby starts by itself' };
    if (id !== this.hostId || this.phase !== 'lobby') return { ok: false, error: 'only the host can start from the lobby' };
    return this.begin(now);
  }

  /** The checks and the countdown, shared by the host's start and a public lobby's own. */
  begin(now) {
    if (this.racers.length < 2) return { ok: false, error: 'a head-to-head needs at least two racers' };
    if (!this.course) return { ok: false, error: 'pick a track first' };
    if (this.racers.some((p) => !p.ready)) return { ok: false, error: 'waiting for everyone to load the track' };
    this.phase = 'countdown';
    this.startAt = now + COUNTDOWN_MS;
    const slots = {};
    this.racers.forEach((p, i) => { slots[p.id] = GRID_SLOTS[i % GRID_SLOTS.length]; });
    this.lastStart = { t: 'start', startAt: this.startAt, slots };
    this.announce();
    this.broadcast(this.lastStart);
    return { ok: true };
  }

  // ------------------------------------------------------------------ chat
  /** A chat line from a player: cleaned, rate-limited, then sent to everyone (the sender too). */
  chat(id, text, now) {
    const p = this.players.get(id);
    const clean = cleanChatText(text);
    if (!p || this.isPublic || !clean || now - p.lastChat < CHAT_MIN_INTERVAL_MS) return false;
    p.lastChat = now;
    const line = { id, name: p.name, text: clean, at: now };
    this.chatLog.push(line);
    if (this.chatLog.length > CHAT_HISTORY) this.chatLog.shift();
    this.broadcast({ t: 'chat', messages: [line] });
    return true;
  }

  // ------------------------------------------------------------------ racing
  /** A player's ship state. Returns false when it was ignored. */
  state(id, raw, now) {
    const p = this.players.get(id);
    const clean = cleanState(raw);
    if (!p || p.spectator || !clean || (this.phase !== 'racing' && this.phase !== 'countdown')) return false;
    if (now - p.stateAt < STATE_MIN_INTERVAL_MS) return false;
    if (p.state && p.stateAt) {
      const dt = Math.max(0.02, (now - p.stateAt) / 1000);
      if (Math.abs(clean.s - p.state.s) > MAX_SPEED * dt + 6) return false;        // teleporting
    }
    p.state = clean;
    p.stateAt = now;
    return true;
  }

  /** The latest state of every player who has sent one. */
  snapshot() {
    return [...this.players.values()].filter((p) => p.state).map((p) => ({ id: p.id, at: p.stateAt, ...p.state }));
  }

  fire(id, weapon, now) {
    const p = this.players.get(id);
    if (!p || p.spectator || this.phase !== 'racing' || !p.state || now - p.lastFire < FIRE_COOLDOWN_MS) return;
    p.lastFire = now;
    this.broadcast({ t: 'fire', from: id, weapon: SHOT_IDS.includes(weapon) ? weapon : SHOT_IDS[0], s: p.state.s, x: p.state.x, h: p.state.heading }, id);
  }

  finish(id, ms, now) {
    const p = this.players.get(id);
    if (!p || p.spectator || p.finished || this.phase !== 'racing') return;
    const t = Number(ms);
    if (!Number.isFinite(t) || t < MIN_RACE_MS || t > 3600000) return;
    p.finished = true; p.ms = Math.round(t);
    if (!this.firstFinishAt) this.firstFinishAt = now;
    this.broadcast({ t: 'finish', id, ms: p.ms });
    this.checkDone();
  }

  /** Move the phases along. Call a few times a second. */
  tick(now) {
    if (this.isPublic) this.tickPublic(now);
    if (this.phase === 'countdown' && now >= this.startAt) { this.phase = 'racing'; this.announce(); }
    if (this.phase === 'racing' && this.firstFinishAt && now - this.firstFinishAt > FINISH_GRACE_MS) this.endRace();
  }

  checkDone() {
    if (this.phase === 'racing' && this.racers.every((p) => p.finished)) this.endRace();
  }

  endRace() {
    if (this.phase === 'done') return;
    this.phase = 'done';
    this.doneAt = this.lastTick;
    const all = this.racers;
    const order = [...all.filter((p) => p.finished).sort((a, b) => a.ms - b.ms), ...all.filter((p) => !p.finished).sort((a, b) => (b.state?.s ?? 0) - (a.state?.s ?? 0))]
      .map((p) => ({ id: p.id, ms: p.ms }));
    if (this.league) this.league.record(order, this.players);
    this.broadcast({ t: 'results', order });
    this.announce();
  }

  // ------------------------------------------------------------------ public lobbies
  /**
   * A public room runs itself. In the lobby: two ready racers start a countdown; when it ends, the ready racers
   * race and anyone still loading watches (one slow loader never holds a stranger's race up). After the results:
   * back to the lobby on a new track.
   */
  tickPublic(now) {
    this.lastTick = now;
    if (this.phase === 'lobby') {
      const ready = this.racers.filter((p) => p.ready).length >= 2 && !!this.course;
      if (ready && !this.autoStartAt) { this.autoStartAt = now + PUBLIC_START_DELAY_MS; this.announce(); }
      else if (!ready && this.autoStartAt) { this.autoStartAt = 0; this.announce(); }
      else if (ready && now >= this.autoStartAt) {
        for (const p of this.racers) if (!p.ready) p.spectator = true;
        this.autoStartAt = 0;
        this.begin(now);
      }
    } else if (this.phase === 'done' && this.doneAt && now - this.doneAt >= PUBLIC_REMATCH_MS) {
      this.course = this.nextCourse();
      this.reset();
    }
  }

  /** A track from the pool, not the one just raced when there is a choice. */
  nextCourse() {
    const others = this.pool.filter((c) => c.songId !== this.course?.songId);
    const from = others.length ? others : this.pool;
    return from.length ? from[Math.floor(this.random() * from.length) % from.length] : this.course;
  }

  /** Back to the lobby for another race (host only; a public room does it by itself): the league's next track, or the same one again. */
  rematch(id) {
    if (this.isPublic || id !== this.hostId || this.phase !== 'done') return;
    if (this.league?.done) this.league = null;
    if (this.league) this.course = this.league.course;
    this.reset();
  }

  reset() {
    this.phase = 'lobby'; this.doneAt = 0; this.autoStartAt = 0; this.firstFinishAt = 0; this.startAt = 0; this.lastStart = null;
    for (const p of this.players.values()) Object.assign(p, { spectator: false, ready: false, state: null, stateAt: 0, finished: false, ms: null });
    this.announce();
  }
}

/** A course is a library song id or a builder track's share code. */
export function validCourse(course) {
  if (!course || typeof course !== 'object') return false;
  if (typeof course.songId === 'string') return /^[a-z0-9-]{1,64}$/.test(course.songId);
  return typeof course.race === 'string' && course.race.length > 0 && course.race.length <= 4000 && /^[A-Za-z0-9_-]+$/.test(course.race);
}
