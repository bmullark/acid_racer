/**
 * The live-race protocol, shared by the browser and the server. Messages are small JSON objects with a
 * type `t`. See docs/architecture/online.md for the model.
 *
 * client -> server
 *   create { name, character, course, league? }   open a private room (course: { songId } or { race: <share code> }; league: library ids to race in turn)
 *   quick  { name, character, songs }        public lobby: join an open public room, or open one (songs: library ids the room may pick from)
 *   join   { room, name, character }         enter a room (a private room everyone has left opens again under its code)
 *   ready  { ready }                          my song is loaded / not
 *   course { course }                         host changes the track (in the lobby, or after the results: ends any league)
 *   league { songs }                          host starts a league over these library ids (in the lobby, or after the results)
 *   start  {}                                 host starts the countdown
 *   rematch {}                                host, after the results: the next league race, or the same track again
 *   state  { s, x, y, vs, vx, vy, pitch, heading, roll, spin, boost, drift }   my ship, ~20 times a second
 *   fire   { weapon }                         I fired my weapon or an orb shot ('bolt') (victims apply it to themselves)
 *   finish { ms }                             I crossed the line
 *   chat   { text }                           say something to the room
 *   ping   { c }                              clock sync
 *   leave  {}
 *
 * server -> client
 *   room    { code, you, hostId, course, phase, public, startsAt, league, players: [{ id, name, character, ready, finished, ms, spectator }] }
 *           (league: null, or { races, round, done, standings: [{ id, name, points, wins }] }; round counts the races run)
 *           (someone who joins after the lobby is a spectator until the next lobby, when they become a racer)
 *   start   { startAt, slots: { id: [s, x] } }       startAt is server time (ms); a spectator who joins mid-race is sent it too
 *   snap    { now, players: [{ id, at, s, x, y, vs, vx, vy, pitch, heading, roll, spin, boost, drift }] }
 *   fire    { from, weapon, s, x, h }              h: the shooter's heading (an orb shot flies straight along it)
 *   finish  { id, ms }
 *   results { order: [{ id, ms }] }
 *   chat    { messages: [{ id, name, text, at }] }   new line(s); a joiner first gets the recent history (private rooms only: a public lobby has no chat)
 *   pong    { c, t }
 *   error   { message }
 */
export const PROTOCOL_VERSION = 1;
export const MAX_PLAYERS = 8;               // racers in a room
export const MAX_SPECTATORS = 8;            // extra people who may watch
export const COUNTDOWN_MS = 5000;           // from "start" to GO; everyone's 3-2-1 counts down to the same instant
export const SNAPSHOT_HZ = 20;
export const STATE_MIN_INTERVAL_MS = 30;    // a client may not send state faster than this
export const FINISH_GRACE_MS = 30000;       // results are called this long after the first finisher
export const MAX_MESSAGE_BYTES = 4096;
export const MAX_CHAT_LENGTH = 200;         // characters per chat line
export const PUBLIC_START_DELAY_MS = 8000; // a public lobby starts this long after two racers are ready (nobody is host)
export const PUBLIC_REMATCH_MS = 20000;     // a public room returns to its lobby, on a new track, this long after the results
export const MAX_QUICK_SONGS = 50;          // library ids a 'quick' request may offer
export const MAX_LEAGUE_RACES = 20;         // tracks in a private room's league
export const CHAT_MIN_INTERVAL_MS = 600;    // a player may not chat faster than this
export const CHAT_HISTORY = 40;             // lines kept for people who join later
export const MAX_SPEED = 95;                // units per second a ship can plausibly cover (cruise is 20; a stacked boost about 60)
export const MIN_RACE_MS = 15000;           // no finish counts if it is faster than this
export const FIRE_COOLDOWN_MS = 200;
export const PRESENCE_PING_MS = 30000;      // an open tab tells the server it is there this often ...
export const PRESENCE_EXPIRE_MS = 75000;    // ... and drops off the online count after this long silent
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // no I, L, O, 0, 1
export const ROOM_CODE_LENGTH = 5;
// [s, x] on the starting grid. Every x is inside a boost pad's reach (PAD_HALF_WIDTH): a racer who is not steering
// still crosses the pads, so the racers on the outside of the grid are not left without boost.
export const GRID_SLOTS = [[8, 0], [5, -3.4], [5, 3.4], [2, -1.7], [2, 1.7], [-1, -3.4], [-1, 3.4], [-4, 0]];

/** Numeric fields of a ship state, each with the range the server clamps it to. */
export const STATE_FIELDS = {
  s: [0, 1e5], x: [-60, 60], y: [-500, 2000], vs: [0, 200], vx: [-80, 80], vy: [-120, 120],
  pitch: [-7, 7], heading: [-20, 20], roll: [-4, 4], spin: [-60, 60], boost: [0, 2], drift: [0, 3],
};

/** A copy of `raw` with only the known numeric fields, each clamped, or null if it isn't usable. */
export function cleanState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  for (const [key, [lo, hi]] of Object.entries(STATE_FIELDS)) {
    const v = Number(raw[key]);
    if (!Number.isFinite(v)) { if (key === 's' || key === 'x') return null; out[key] = 0; continue; }
    out[key] = Math.min(hi, Math.max(lo, v));
  }
  return out;
}

/** A short, safe display name. */
export const cleanPlayerName = (name) => String(name ?? '').replace(/[^\p{L}\p{N} _.'&!-]/gu, '').trim().slice(0, 18) || 'RACER';

/** A chat line with control characters removed, trimmed and cut to length ('' if nothing is left). */
export const cleanChatText = (text) => String(text ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_CHAT_LENGTH);
