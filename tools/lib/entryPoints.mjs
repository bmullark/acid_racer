import { spawnSync } from 'node:child_process';

/**
 * Where the menu radio may tune in to a song: read from the waveform. A good entry point is the
 * first beat of a bar where the low end jumps up (a drop: the kick and bass come back in) into
 * 8 bars at least as loud as the song usually is. Every bar is a candidate, not only every 8th:
 * arrangements do not always keep their phrases on an 8-bar grid. When a song has too few drops,
 * the starts of loud phrases fill in. Picked in the first 80% of the song,
 * so the listener hears a good run of it before it ends. The radio tunes in a couple of seconds
 * early (whole bars, so it stays on the beat): you hear the build, then the drop, not the middle of it.
 */
const SR = 8000;
const LOW_HZ = 150;              // the kick and bass live under here
const PHRASE_BARS = 8;
const RISE_BARS = 2;             // compare the 2 bars after a bar line with the 2 before it
const MIN_RISE = 1.5;            // low end this many times louder after than before counts as a drop
const MIN_GAP_BARS = 16;         // entry points at least this far apart
const MAX_POINTS = 6;
const MIN_POINTS = 3;
const LAST_FRACTION = 0.8;
const LEAD_SECONDS = 3;          // tune in about this long before the drop, rounded to whole bars

const mean = (a, from, to) => { let s = 0, n = 0; for (let i = Math.max(0, from); i < Math.min(a.length, to); i++) { s += a[i]; n++; } return n ? s / n : 0; };
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] || 0; };

/**
 * Pick entry bars from per-bar loudness (`full`: the whole mix, `low`: under 150 Hz), best first then in song order.
 * Pure, so it can be tested without audio.
 */
export function pickEntryBars(full, low) {
  const bars = full.length, loud = median(full);
  const candidates = [];
  for (let b = RISE_BARS; b < bars * LAST_FRACTION && b + PHRASE_BARS <= bars; b++) {
    const rise = mean(low, b, b + RISE_BARS) / Math.max(1e-6, mean(low, b - RISE_BARS, b));
    const after = mean(full, b, b + PHRASE_BARS);
    if (after >= loud) candidates.push({ bar: b, rise, after });
  }
  const chosen = [];
  const take = (list) => {
    for (const c of list) {
      if (chosen.length >= MAX_POINTS) return;
      if (chosen.every((bar) => Math.abs(bar - c.bar) >= MIN_GAP_BARS)) chosen.push(c.bar);
    }
  };
  take(candidates.filter((c) => c.rise >= MIN_RISE).sort((a, b) => b.rise - a.rise));
  if (chosen.length < MIN_POINTS) take(candidates.filter((c) => c.bar % PHRASE_BARS === 0).sort((a, b) => b.after - a.after));
  return chosen.sort((a, b) => a - b);
}

/** Per-bar RMS of the mix and of its low end, on the song's grid (bar 0 starts at `offset` seconds); null if ffmpeg cannot read it. */
export function barLoudness(audioFile, { bpm, offset = 0 }) {
  const run = spawnSync('ffmpeg', ['-v', 'error', '-i', audioFile, '-ac', '1', '-ar', String(SR), '-f', 's16le', '-'], { maxBuffer: 1 << 30 });
  if (run.status !== 0 || !run.stdout?.length) return null;
  const pcm = new Int16Array(run.stdout.buffer, run.stdout.byteOffset, Math.floor(run.stdout.length / 2));
  const barSamples = (4 * 60 / bpm) * SR, start = Math.max(0, Math.round(offset * SR));
  const count = Math.floor((pcm.length - start) / barSamples);
  const full = new Float64Array(count), low = new Float64Array(count);
  const a = 1 - Math.exp((-2 * Math.PI * LOW_HZ) / SR);
  let y = 0;
  for (let i = 0; i < start; i++) y += a * (pcm[i] - y);
  for (let bar = 0; bar < count; bar++) {
    const from = start + Math.round(bar * barSamples), to = start + Math.round((bar + 1) * barSamples);
    let sf = 0, sl = 0;
    for (let i = from; i < to; i++) { const x = pcm[i]; y += a * (x - y); sf += x * x; sl += y * y; }
    full[bar] = Math.sqrt(sf / (to - from));
    low[bar] = Math.sqrt(sl / (to - from));
  }
  return { full, low };
}

/** How many whole bars before a drop to tune in: about LEAD_SECONDS, at least one. */
export const leadBars = (bpm) => Math.max(1, Math.round(LEAD_SECONDS / (4 * 60 / bpm)));

/** Entry points in seconds for a mix (a lead-in before each drop), or [] when it cannot be read. */
export function radioEntryPoints(audioFile, { bpm, offset = 0 }) {
  const loudness = barLoudness(audioFile, { bpm, offset });
  if (!loudness) return [];
  const barSeconds = 4 * 60 / bpm, lead = leadBars(bpm);
  return pickEntryBars(loudness.full, loudness.low).map((bar) => Math.round((offset + Math.max(0, bar - lead) * barSeconds) * 1000) / 1000);
}
