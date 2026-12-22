import { WebSocketServer } from 'ws';
import crypto from 'node:crypto';
import { Room, validCourse } from './room.js';
import { coursePool, findPublicRoom } from './matchmaking.js';
import { SNAPSHOT_HZ, MAX_MESSAGE_BYTES, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '../src/net/protocol.js';

const MAX_ROOMS = 200;
const TICK_MS = 1000 / SNAPSHOT_HZ;

/** A short random room code. */
function makeCode(taken) {
  for (;;) {
    let code = '';
    const bytes = crypto.randomBytes(ROOM_CODE_LENGTH);
    for (const b of bytes) code += ROOM_CODE_ALPHABET[b % ROOM_CODE_ALPHABET.length];
    if (!taken.has(code)) return code;
  }
}

/**
 * Attach live rooms to a Node http server at `path` (default /ws). One connection = one player.
 * The Room does all the thinking; this file only turns sockets into method calls (and a Cloudflare Durable
 * Object would be a second adapter doing the same).
 * @returns {{ close: () => void, rooms: Map<string, Room> }}
 */
export function attachRooms(server, { path = '/ws', now = () => Date.now() } = {}) {
  const wss = new WebSocketServer({ server, path, maxPayload: MAX_MESSAGE_BYTES });
  const rooms = new Map();
  const sockets = new Map();                  // player id -> socket
  const roomOf = new Map();                   // player id -> room

  const send = (id, message) => { const ws = sockets.get(id); if (ws && ws.readyState === 1) ws.send(JSON.stringify(message)); };
  const fail = (id, message) => send(id, { t: 'error', message });

  function leave(id) {
    const room = roomOf.get(id);
    roomOf.delete(id);
    if (!room) return;
    room.leave(id, now());
    if (room.isEmpty) rooms.delete(room.code);
  }

  function handle(id, msg) {
    const t = now();
    const room = roomOf.get(id);
    switch (msg.t) {
      case 'ping': send(id, { t: 'pong', c: msg.c, s: t }); break;
      case 'create': {
        if (room) return fail(id, 'you are already in a room');
        if (rooms.size >= MAX_ROOMS) return fail(id, 'the server is full, try again later');
        if (!validCourse(msg.course)) return fail(id, 'that track cannot be raced');
        const created = new Room(makeCode(rooms), { send });
        rooms.set(created.code, created);
        roomOf.set(id, created);
        created.join(id, msg, msg.course);
        if (msg.league !== undefined && !created.startLeague(id, msg.league)) fail(id, 'that league cannot be raced: the room races one track');
        break;
      }
      case 'quick': {
        if (room) return fail(id, 'you are already in a room');
        const pool = coursePool(msg.songs);
        if (!pool.length) return fail(id, 'no tracks to race');
        let target = findPublicRoom(rooms.values(), pool);
        if (!target) {
          if (rooms.size >= MAX_ROOMS) return fail(id, 'the server is full, try again later');
          target = new Room(makeCode(rooms), { send, isPublic: true, pool });
          rooms.set(target.code, target);
          target.join(id, msg, pool[Math.floor(Math.random() * pool.length)]);
        } else if (!target.join(id, msg).ok) return fail(id, 'room is full');
        roomOf.set(id, target);
        break;
      }
      case 'join': {
        if (room) return fail(id, 'you are already in a room');
        const target = rooms.get(String(msg.room || '').toUpperCase());
        if (!target) return fail(id, 'no such room');
        const result = target.join(id, msg);
        if (!result.ok) return fail(id, result.error);
        roomOf.set(id, target);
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

  wss.on('connection', (ws) => {
    const id = crypto.randomUUID().slice(0, 8);
    sockets.set(id, ws);
    ws.on('message', (data) => {
      let msg;
      try { msg = JSON.parse(data.toString()); } catch (e) { return; }
      if (msg && typeof msg === 'object' && typeof msg.t === 'string') handle(id, msg);
    });
    ws.on('close', () => { leave(id); sockets.delete(id); });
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

  return { rooms, close: () => { clearInterval(timer); wss.close(); for (const ws of sockets.values()) ws.terminate(); } };
}
