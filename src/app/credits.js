/**
 * Who made the music and where to hear more. The songs are the artist's own and are published
 * "all rights reserved" with a free-listening permission (MUSIC-LICENSE.md); the code is MIT.
 */
export const ARTIST = 'YERRMAAN';
export const ARTIST_URL = 'https://soundcloud.com/yerrmaan';
export const COPYRIGHT_YEAR = 2026;
export const SOURCE_URL = 'https://github.com/bmullark/acid_racer';

/**
 * A library entry's SoundCloud link, or null. index.json is hand-edited, so anything that is not
 * an https SoundCloud URL is ignored rather than rendered as a link.
 */
export function soundcloudUrl(entry) {
  try {
    const url = new URL(entry?.soundcloud);
    const host = url.hostname.replace(/^www\.|^m\./, '');
    return url.protocol === 'https:' && (host === 'soundcloud.com' || host === 'on.soundcloud.com') ? url.href : null;
  } catch {
    return null;
  }
}

/**
 * The notes shown under a song: who it samples, and an `ai` disclosure when part of it is
 * machine-made. Both are hand-written in index.json; anything that is not text is dropped.
 */
export function songCredits(entry) {
  const samples = (Array.isArray(entry?.samples) ? entry.samples : []).filter((s) => typeof s === 'string' && s.trim());
  const ai = typeof entry?.ai === 'string' && entry.ai.trim() ? entry.ai.trim() : null;
  return { samples, ai };
}

/** Who a song is by: the artist, unless index.json names someone else (a rework of another act's song). */
export const artistOf = (entry) => entry?.artist || ARTIST;

/** Where "listen" goes for a song: its own SoundCloud page, or the artist's when it has none. */
export const listenUrl = (entry) => soundcloudUrl(entry) ?? ARTIST_URL;
