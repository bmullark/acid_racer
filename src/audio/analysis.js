// Offline analysis of a decoded song: tempo, beat phase, waveform overview and
// "drop" candidates (big energy lifts) so the builder can line pieces up with them.

export function analyze(buffer) {
  const sr = buffer.sampleRate;
  const a = buffer.getChannelData(0);
  const b = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : a;
  const hop = Math.round(sr * 0.01);                 // 10 ms frames
  const frames = Math.floor(buffer.length / hop);

  const full = new Float32Array(frames);
  const low = new Float32Array(frames);
  let lp = 0;
  for (let f = 0; f < frames; f++) {
    let ef = 0, el = 0;
    const base = f * hop;
    for (let i = 0; i < hop; i++) {
      const v = (a[base + i] + b[base + i]) * 0.5;
      lp += (v - lp) * 0.02;                          // ~140 Hz one-pole
      ef += v * v; el += lp * lp;
    }
    full[f] = Math.log(1 + 200 * ef / hop);
    low[f] = Math.log(1 + 800 * el / hop);
  }

  // onset strength = positive flux, low band weighted (kick drums carry the beat)
  const onset = new Float32Array(frames);
  for (let f = 1; f < frames; f++) {
    onset[f] = Math.max(0, low[f] - low[f - 1]) + 0.5 * Math.max(0, full[f] - full[f - 1]);
  }

  // tempo: autocorrelation of onsets at fractional lags, with a tempo prior
  const score = (bpm) => {
    const lag = 6000 / bpm;
    let sum = 0, cnt = 0;
    for (let f = 0; f + lag * 2 < frames; f++) {
      const p = f + lag, i = Math.floor(p), fr = p - i;
      const q = f + lag * 2, j = Math.floor(q), fq = q - j;
      const o = onset[f];
      if (o <= 0) continue;
      sum += o * ((onset[i] * (1 - fr) + onset[i + 1] * fr) + 0.5 * (onset[j] * (1 - fq) + onset[j + 1] * fq));
      cnt++;
    }
    return cnt ? sum / cnt : 0;
  };
  let best = 120, bestScore = -1;
  for (let bpm = 70; bpm <= 180; bpm += 0.25) {
    const prior = Math.exp(-0.5 * (Math.log2(bpm / 125) / 0.55) ** 2);
    const sc = score(bpm) * prior;
    if (sc > bestScore) { bestScore = sc; best = bpm; }
  }
  // refine
  let rb = best, rs = -1;
  for (let bpm = best - 0.5; bpm <= best + 0.5; bpm += 0.02) {
    const sc = score(bpm);
    if (sc > rs) { rs = sc; rb = bpm; }
  }
  const bpm = Math.round(rb * 10) / 10;

  // beat phase
  const period = 6000 / bpm;
  let bestPhase = 0, bp = -1;
  for (let ph = 0; ph < period; ph += 0.5) {
    let sum = 0;
    for (let p = ph; p < frames - 1; p += period) sum += onset[Math.round(p)];
    if (sum > bp) { bp = sum; bestPhase = ph; }
  }
  const offset = bestPhase / 100;

  // waveform overview
  const W = 2000;
  const peaks = new Float32Array(W);
  const per = buffer.length / W;
  for (let i = 0; i < W; i++) {
    let m = 0;
    const s0 = Math.floor(i * per), s1 = Math.floor((i + 1) * per);
    const stride = Math.max(1, ((s1 - s0) / 64) | 0);
    for (let j = s0; j < s1; j += stride) m = Math.max(m, Math.abs(a[j]), Math.abs(b[j]));
    peaks[i] = m;
  }

  // drops: energy over the next 4 s minus the previous 4 s
  const rmsFrames = Math.floor(frames / 50);              // 0.5 s windows
  const rms = new Float32Array(rmsFrames);
  for (let i = 0; i < rmsFrames; i++) {
    let s = 0;
    for (let f = i * 50; f < (i + 1) * 50; f++) s += Math.exp(full[f]) - 1;
    rms[i] = Math.sqrt(s / 50);
  }
  const win = 8;
  const jump = new Float32Array(rmsFrames);
  for (let i = win; i < rmsFrames - win; i++) {
    let before = 0, after = 0;
    for (let k = 1; k <= win; k++) { before += rms[i - k]; after += rms[i + k - 1]; }
    jump[i] = (after - before) / win;
  }
  const mean = jump.reduce((s, v) => s + v, 0) / (jump.length || 1);
  const sd = Math.sqrt(jump.reduce((s, v) => s + (v - mean) ** 2, 0) / (jump.length || 1)) || 1;
  const cand = [];
  for (let i = win; i < rmsFrames - win; i++) {
    if (jump[i] > mean + 1.2 * sd && jump[i] >= jump[i - 1] && jump[i] >= jump[i + 1]) cand.push({ t: i * 0.5, v: jump[i] });
  }
  cand.sort((x, y) => y.v - x.v);
  const drops = [];
  for (const c of cand) {
    if (drops.every((d) => Math.abs(d - c.t) > 12)) drops.push(c.t);
    if (drops.length >= 6) break;
  }
  drops.sort((x, y) => x - y);

  return { bpm, offset, peaks, drops, duration: buffer.duration };
}
