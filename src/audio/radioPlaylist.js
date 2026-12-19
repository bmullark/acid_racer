/**
 * The landing radio's choices, kept apart from the <audio> element so they can be tested:
 * which song comes on next, and where to tune in to the first one.
 */
const TUNE_IN_BEFORE = 0.7;          // never tune in to the last 30% of a song, or it ends straight away

/** A random library song other than the one that just played (unless it is the only one). */
export function nextStation(entries, previousId, random) {
  const others = entries.filter((e) => e.id !== previousId);
  const pool = others.length ? others : entries;
  return pool.length ? pool[Math.floor(random() * pool.length)] : null;
}

/**
 * Seconds into a song to tune in at: one of its entry points (song.json `radio`, found in the waveform
 * by tools/radio-entries.mjs: the drops), else a random point in its first 70%, else 0 when the length is unknown.
 */
export function tuneInAt(duration, random, entries = []) {
  const known = Number.isFinite(duration) && duration > 0;
  const usable = (Array.isArray(entries) ? entries : []).filter((t) => Number.isFinite(t) && t >= 0 && (!known || t < duration));
  if (usable.length) return usable[Math.floor(random() * usable.length)];
  return known ? random() * duration * TUNE_IN_BEFORE : 0;
}
