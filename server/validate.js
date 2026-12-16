import { decodeRace } from '../src/share/trackCodec.js';
import { Track } from '../src/sim/track.js';

export const LIMITS = { maxCodeLength: 4000, maxPieces: 400, maxLength: 12000, maxNameLength: 24, maxTimeMs: 3600_000 };

/** Strip anything that isn't plain printable text, trim and cap the length (names are shown in the UI). */
export const cleanName = (name, max = LIMITS.maxNameLength) =>
  String(name ?? '').replace(/[^\p{L}\p{N} _.'&!-]/gu, '').trim().slice(0, max);

/**
 * Check a submitted share code the way the server must: decode it, rebuild the
 * Track with the same simulation code the browser uses, and reject anything
 * oversize or malformed. Returns { race, track } or throws a user-safe Error.
 */
export function validateRaceCode(code) {
  if (typeof code !== 'string' || !code || code.length > LIMITS.maxCodeLength) throw new Error('race code missing or too long');
  const race = decodeRace(code);                       // throws on garbage
  if (!race.pieces.length) throw new Error('a race needs at least one piece');
  if (race.pieces.length > LIMITS.maxPieces) throw new Error(`too many pieces (max ${LIMITS.maxPieces})`);
  const track = new Track(race.pieces);
  if (track.length > LIMITS.maxLength) throw new Error('track is too long');
  race.name = cleanName(race.name) || 'UNTITLED';
  return { race, track };
}
