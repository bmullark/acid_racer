import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

/**
 * Turn a sample from the artist's own project into the race's boost sound.
 * Slices `len` seconds from `start`, fades both ends so it never clicks, trims the
 * harsh top end and writes a 16-bit wav. Needs ffmpeg for anything but a plain wav copy.
 */
export function exportBoostSample(source, dest, { start = 0, len = 1.5 } = {}) {
  if (start === 'auto') start = loudestWindow(source, len);
  const filters = [`afade=t=in:d=0.04`, `afade=t=out:st=${Math.max(0, len - 0.35)}:d=0.35`, 'lowpass=f=6000', 'loudnorm=I=-20:TP=-3'].join(',');
  const run = spawnSync('ffmpeg', ['-y', '-v', 'error', '-ss', String(start), '-t', String(len), '-i', source, '-ac', '2', '-ar', '44100', '-af', filters, '-c:a', 'pcm_s16le', dest]);
  if (run.status === 0) return true;
  if (/\.wav$/i.test(source)) { fs.copyFileSync(source, dest); return true; }
  console.warn(`  ! could not convert ${path.basename(source)} (is ffmpeg installed?)`);
  return false;
}

/** Start (seconds) of the loudest `len`-second stretch of a file: the best part of a vocal or pad to lift a swell from. */
export function loudestWindow(source, len) {
  const rate = 4000;
  const run = spawnSync('ffmpeg', ['-v', 'error', '-i', source, '-ac', '1', '-ar', String(rate), '-f', 's16le', '-'], { maxBuffer: 1 << 28 });
  if (run.status !== 0 || !run.stdout?.length) return 0;
  const pcm = new Int16Array(run.stdout.buffer, run.stdout.byteOffset, Math.floor(run.stdout.length / 2));
  const hop = rate / 10, frames = Math.floor(pcm.length / hop), span = Math.round(len * 10);
  const rms = new Float32Array(frames);
  for (let i = 0; i < frames; i++) { let sum = 0; for (let k = 0; k < hop; k++) sum += pcm[i * hop + k] ** 2; rms[i] = Math.sqrt(sum / hop); }
  let best = 0, bestSum = -1, running = rms.slice(0, span).reduce((a, b) => a + b, 0);
  for (let i = 0; i + span <= frames; i++) {
    if (i > 0) running += rms[i + span - 1] - rms[i - 1];
    if (running > bestSum) { bestSum = running; best = i; }
  }
  return best / 10;
}
