/** Time formatting for the UI. */

/** 125 -> "2:05". Negative and non-finite values are handled. */
export function formatClock(seconds) {
  if (!isFinite(seconds)) return '--:--';
  const sign = seconds < 0 ? '-' : '';
  const t = Math.abs(seconds);
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${sign}${m}:${String(s).padStart(2, '0')}`;
}

/** 65.5 -> "1:05.50" (race timer). */
export function formatRaceTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}
