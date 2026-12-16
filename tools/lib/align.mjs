import { spawnSync } from 'node:child_process';

const SR = 8000;                 // analysis sample rate
const FRAME_RATE = 200;          // envelope frames per second
const SEARCH = [-0.12, 0.3, 0.002];   // seconds: from, to, step. Whole-beat shifts can't be told apart, so stay near zero
const WINDOW_BEATS = 120;        // kicks are matched in windows this long, to see drift across the song
const MIN_WINDOW_KICKS = 20;
const MIN_CONFIDENCE = 1.8;      // a window this much better than average counts as a real lock
const MAX_TEMPO_FIX = 0.002;     // never "correct" the tempo by more than 0.2%

/** Low-passed onset envelope of a mix (the kick shows up here), or null when ffmpeg can't read it. */
function onsetEnvelope(audioFile) {
  const run = spawnSync('ffmpeg', ['-v', 'error', '-i', audioFile, '-ac', '1', '-ar', String(SR), '-af', 'lowpass=f=120', '-f', 's16le', '-'], { maxBuffer: 1 << 30 });
  if (run.status !== 0 || !run.stdout?.length) return null;
  const pcm = new Int16Array(run.stdout.buffer, run.stdout.byteOffset, Math.floor(run.stdout.length / 2));
  const hop = SR / FRAME_RATE;
  const env = new Float32Array(Math.floor(pcm.length / hop));
  for (let i = 0; i < env.length; i++) { let sum = 0; for (let k = 0; k < hop; k++) sum += Math.abs(pcm[i * hop + k]); env[i] = sum / hop; }
  const onset = new Float32Array(env.length);
  for (let i = 3; i < env.length; i++) onset[i] = Math.max(0, env[i] - env[i - 3]);
  return onset;
}

/** Slide kick positions over the onsets; the offset (seconds) where they line up best, and how sharp that lock is. */
function bestOffset(onset, kickBeats, bpm) {
  const beatSeconds = 60 / bpm;
  const usable = kickBeats.filter((b) => b * beatSeconds < onset.length / FRAME_RATE - 2);
  let best = 0, bestScore = -1, total = 0, tries = 0;
  for (let off = SEARCH[0]; off <= SEARCH[1]; off += SEARCH[2]) {
    let score = 0;
    for (const beat of usable) { const i = Math.round((beat * beatSeconds + off) * FRAME_RATE); if (i >= 0 && i < onset.length) score += onset[i]; }
    total += score; tries++;
    if (score > bestScore) { bestScore = score; best = off; }
  }
  return { offset: best, confidence: bestScore / ((total / tries) || 1) };
}

/**
 * Work out how the exported mix sits against the arrangement's beat grid.
 * MP3 encoders pad the start, and a mix can run a hair fast or slow against the set's
 * nominal tempo; over six minutes that is enough to make a "perfect" tap feel late.
 * Kicks from the .als are matched against the mix in windows; a straight-line fit of the
 * window offsets gives a start `offset` (seconds) and a corrected `bpm`.
 * @returns {{ offset: number, bpm: number, confidence: number }} confidence ~1 means the set and the mix probably don't match
 */
export function measureTiming(audioFile, kickBeats, bpm) {
  const none = { offset: 0, bpm, confidence: 0 };
  const onset = onsetEnvelope(audioFile);
  if (!onset || !kickBeats.length) return none;
  const whole = bestOffset(onset, kickBeats, bpm);
  const points = [];                                              // [seconds into the song, offset]
  const last = Math.max(...kickBeats);
  for (let a = 0; a < last; a += WINDOW_BEATS) {
    const window = kickBeats.filter((b) => b >= a && b < a + WINDOW_BEATS);
    if (window.length < MIN_WINDOW_KICKS) continue;
    const fit = bestOffset(onset, window, bpm);
    if (fit.confidence >= MIN_CONFIDENCE) points.push([(window.reduce((x, y) => x + y, 0) / window.length) * (60 / bpm), fit.offset]);
  }
  const round = (v, p = 1000) => Math.round(v * p) / p;
  if (points.length < 3) return { offset: round(whole.offset), bpm, confidence: whole.confidence };
  const n = points.length, mx = points.reduce((a, p) => a + p[0], 0) / n, my = points.reduce((a, p) => a + p[1], 0) / n;
  const slope = points.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / (points.reduce((a, p) => a + (p[0] - mx) ** 2, 0) || 1);
  const intercept = my - slope * mx;
  if (Math.abs(slope) > MAX_TEMPO_FIX) return { offset: round(whole.offset), bpm, confidence: whole.confidence };
  return { offset: round(intercept), bpm: round(bpm / (1 + slope), 10000), confidence: whole.confidence };
}
