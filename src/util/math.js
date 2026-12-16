/** Small numeric helpers shared by every layer. */

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/** Hermite ease, 0..1 -> 0..1 (input is clamped). */
export const smoothstep01 = (t) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

/** Frame-rate independent exponential smoothing of `cur` toward `target` with time constant `tau`. */
export const smooth = (cur, target, dt, tau) => cur + (target - cur) * (1 - Math.exp(-dt / tau));

/** Deterministic 32-bit linear congruential generator returning floats in [0, 1). */
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/** Box blur of a Float32Array (edges use the samples that exist). */
export function boxBlur(src, radius) {
  const n = src.length;
  const out = new Float32Array(n);
  const width = radius * 2 + 1;
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      const j = i + k;
      if (j >= 0 && j < n) sum += src[j];
    }
    out[i] = sum / width;
  }
  return out;
}
