import { WebSocketServer } from 'ws';
import crypto from 'node:crypto';
import { Room, validCourse } from './room.js';
import { Lobbies } from './lobbies.js';
import { MemoryStore } from './store.js';
import { coursePool, findPublicRoom } from './matchmaking.js';
import { RateLimiter, MAX_SOCKETS_PER_ADDRESS, MAX_MESSAGES_PER_SECOND } from './rateLimit.js';
import { clientOf, addressKey } from './client.js';
import { SNAPSHOT_HZ, MAX_MESSAGE_BYTES } from '../src/net/protocol.js';

const MAX_ROOMS = 200;
const TICK_MS = 1000 / SNAPSHOT_HZ;

const HEARTBEAT_MS = 15000;               // a phone that locks or loses signal never says goodbye: two missed beats and it has left

/**
 * Attach live rooms to a Node http server at `path` (default /ws). One connection = one player.
 * The Room does all the thinking; this file only turns sockets into method calls (and a Cloudflare Durable
 * Object would be a second adapter doing the same). `store` keeps private rooms' codes so their links can be reused;
 * `limits` is how much one address may do (server/rateLimit.js).
 * @returns {{ close: () => void, rooms: Map<string, Room> }}
 */
export function attachRooms(server, { path = '/ws', now = () => Date.now(), store = new MemoryStore(), heartbeatMs = HEARTBEAT_MS, limits = new RateLimiter({ now }) } = {}) {
  const socketsFrom = new Map();              // address -> open sockets
  const addressOf = (req) => addressKey(clientOf(req).ip);

  function verifyClient({ req }, answer) {
    const address = addressOf(req);
    const welcome = (socketsFrom.get(address) ?? 0) < MAX_SOCKETS_PER_ADDRESS && limits.take('connect', address);
    answer(welcome, 429);
  }

  const wss = new WebSocketServer({ server, path, maxPayload: MAX_MESSAGE_BYTES, verifyClient });
  const rooms = new Map();
  const lobbies = new Lobbies(store, { now });
  const sockets = new Map();                  // player id -> socket
  const roomOf = new Map();                   // player id -> room

  const send = (id, message) => { const ws = sockets.get(id); if (ws && ws.readyState === 1) ws.send(JSON.stringify(message)); };
  const fail = (id, message) => send(id, { t: 'error', message });

  const remember = (room) => lobbies.remember(room).catch((e) => console.error('could not remember the lobby', e));

  /** Put a player in a room (opening it if it is new). A lookup may have come first, so check they are still here and still roomless. */
  function enter(id, room, msg, course) {
    if (!sockets.has(id) || roomOf.has(id)) return false;
    if (!rooms.has(room.code) && rooms.size >= MAX_ROOMS) { fail(id, 'the server is full, try again later'); return false; }
    const result = room.join(id, msg, course);
    if (!result.ok) { fail(id, result.error); return false; }
    rooms.set(room.code, room);
    roomOf.set(id, room);
    return true;
  }

  function leave(id) {
    const room = roomOf.get(id);
    roomOf.delete(id);
    if (!room) return;
    room.leave(id);
    if (room.isEmpty) { rooms.delete(room.code); remember(room); }
  }

  /** May this address open another room? Says so if not. */
  function mayOpen(id, address) {
    if (limits.take('openRoom', address)) return true;
    fail(id, 'too many lobbies opened from here, try again later');
    return false;
  }

  async function handle(id, msg, address) {
    const t = now();
    const room = roomOf.get(id);
    switch (msg.t) {
      case 'ping': send(id, { t: 'pong', c: msg.c, s: t }); break;
      case 'create': {
        if (room) return fail(id, 'you are already in a room');
        if (!validCourse(msg.course)) return fail(id, 'that track cannot be raced');
        if (!mayOpen(id, address)) return;
        const created = new Room(await lobbies.freeCode(rooms), { send });
        if (!enter(id, created, msg, msg.course)) return;
        if (msg.league !== undefined && !created.startLeague(id, msg.league)) fail(id, 'that league cannot be raced: the room races one track');
        remember(created);
        break;
      }
      case 'quick': {
        if (room) return fail(id, 'you are already in a room');
        const pool = coursePool(msg.songs);
        if (!pool.length) return fail(id, 'no tracks to race');
        const code = await lobbies.freeCode(rooms);
        const open = findPublicRoom(rooms.values(), pool);
        if (!open && !mayOpen(id, address)) return;
        enter(id, open ?? new Room(code, { send, isPublic: true, pool }), msg, pool[Math.floor(Math.random() * pool.length)]);
        break;
      }
      case 'join': {
        if (room) return fail(id, 'you are already in a room');
        if (!limits.take('joinRoom', address)) return fail(id, 'too many tries, wait a minute');
        const code = String(msg.room || '').toUpperCase();
        const reopened = rooms.has(code) ? null : await lobbies.reopen(code, { send });
        const target = rooms.get(code) ?? reopened;             // someone else may have reopened it while we looked
        if (!target) return fail(id, 'no such room');
        enter(id, target, msg);
        break;
      }
      case 'leave': leave(id); break;
      default: if (!room) return; routeInRoom(id, room, msg, t);
    }
  }

  function routeInRoom(id, room, msg, t) {
    switch (msg.t) {
      case 'ready': room.setReady(id, msg.ready); break;
      case 'course': room.setCourse(id, msg.course); break;
      case 'start': { const r = room.start(id, t); if (!r.ok) fail(id, r.error); break; }
      case 'state': room.state(id, msg, t); break;
      case 'fire': room.fire(id, msg.weapon, t); break;
      case 'finish': room.finish(id, msg.ms, t); break;
      case 'rematch': room.rematch(id); break;
      case 'league': if (!room.startLeague(id, msg.songs)) fail(id, 'that league cannot be raced'); break;
      case 'chat': room.chat(id, msg.text, t); break;
      default: break;
    }
  }

  wss.on('connection', (ws, req) => {
    const id = crypto.randomUUID().slice(0, 8);
    const address = addressOf(req);
    if (address) socketsFrom.set(address, (socketsFrom.get(address) ?? 0) + 1);
    let second = 0, messages = 0;
    sockets.set(id, ws);
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('message', (data) => {
      const thisSecond = Math.floor(now() / 1000);
      if (thisSecond !== second) { second = thisSecond; messages = 0; }
      if (++messages > MAX_MESSAGES_PER_SECOND) return;
      let msg;
      try { msg = JSON.parse(data.toString()); } catch (e) { return; }
      if (msg && typeof msg === 'object' && typeof msg.t === 'string') handle(id, msg, address).catch((e) => { console.error(e); fail(id, 'server error'); });
    });
    ws.on('close', () => {
      leave(id);
      sockets.delete(id);
      if (!address) return;
      const left = socketsFrom.get(address) - 1;
      if (left) socketsFrom.set(address, left); else socketsFrom.delete(address);
    });
    ws.on('error', () => ws.close());
  });

  // phases advance, and snapshots go out at SNAPSHOT_HZ
  const timer = setInterval(() => {
    const t = now();
    for (const room of rooms.values()) {
      room.tick(t);
      if (room.phase === 'racing' || room.phase === 'countdown') room.broadcast({ t: 'snap', now: t, players: room.snapshot() });
    }
  }, TICK_MS);

  const heartbeat = setInterval(() => {
    for (const ws of sockets.values()) {
      if (!ws.isAlive) { ws.terminate(); continue; }
      ws.isAlive = false;
      ws.ping();
    }
  }, heartbeatMs);

  return { rooms, close: () => { clearInterval(timer); clearInterval(heartbeat); wss.close(); for (const ws of sockets.values()) ws.terminate(); } };
}
