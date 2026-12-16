/**
 * Challenge links: "race this track, beat my time". A link carries the track (a library song by id,
 * or a share code for a builder track), who is challenging, their craft and their time.
 *
 *   https://host/#join=<code>
 *
 * The code is URL-safe base64 of a small JSON object. It never contains audio. See docs/features/menu-and-leagues.md.
 */
const MAX_NAME = 24;

const clean = (text) => String(text ?? '').replace(/[^\p{L}\p{N} _.'&!-]/gu, '').trim().slice(0, MAX_NAME);

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(code) {
  const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

/**
 * @param {{ songId?: string, race?: string, host?: string, character?: string, timeMs?: number }} c
 *   `songId` for a library track, or `race` (a share code, see trackCodec.js) for a builder track.
 */
export function encodeChallenge(c) {
  if (!c.songId && !c.race) throw new Error('a challenge needs a track');
  const body = { v: 1 };
  if (c.songId) body.song = c.songId; else body.race = c.race;
  if (c.host) body.host = clean(c.host);
  if (c.character) body.char = c.character;
  if (Number.isFinite(c.timeMs) && c.timeMs > 0) body.time = Math.round(c.timeMs);
  return toBase64Url(JSON.stringify(body));
}

/** @returns {{ songId: string|null, race: string|null, host: string, character: string|null, timeMs: number|null }} */
export function decodeChallenge(code) {
  let body;
  try { body = JSON.parse(fromBase64Url(code)); } catch (e) { throw new Error('that challenge link is damaged'); }
  if (!body || body.v !== 1 || (!body.song && !body.race)) throw new Error('that challenge link is not recognised');
  return {
    songId: typeof body.song === 'string' ? body.song.slice(0, 64) : null,
    race: typeof body.race === 'string' ? body.race : null,
    host: clean(body.host) || 'A FRIEND',
    character: typeof body.char === 'string' ? body.char.slice(0, 16) : null,
    timeMs: Number.isFinite(body.time) && body.time > 0 ? body.time : null,
  };
}

/** The `#join=` code in a URL hash, or null. */
export const joinCodeFromHash = (hash) => /[#&]join=([A-Za-z0-9_-]+)/.exec(hash || '')?.[1] ?? null;

/** The full link for a page location. */
export const challengeLink = (location, code) => `${location.origin}${location.pathname}#join=${code}`;
