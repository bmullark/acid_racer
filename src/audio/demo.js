// Built-in acid-house loop, rendered offline into an AudioBuffer so it goes
// through exactly the same pipeline as a track the user loads.

export const DEMO_BPM = 128;
const BARS = 64;

function lcg(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

const CHUNK = 8;                      // bars per offline graph (one giant graph renders very slowly)
const TAIL = 5;                       // seconds of ring-out rendered past each chunk

export async function renderDemo(sampleRate = 44100) {
  const bar = (60 / DEMO_BPM) * 4;
  const total = Math.ceil((BARS * bar + 2) * sampleRate);
  const out = new AudioBuffer({ numberOfChannels: 2, length: total, sampleRate });
  const rnd = lcg(1337);
  for (let b0 = 0; b0 < BARS; b0 += CHUNK) {
    const buf = await renderChunk(b0, Math.min(BARS, b0 + CHUNK), sampleRate, rnd);
    const at = Math.round(b0 * bar * sampleRate);
    for (let c = 0; c < 2; c++) {
      const src = buf.getChannelData(c), dst = out.getChannelData(c);
      for (let i = 0, n = Math.min(src.length, total - at); i < n; i++) dst[at + i] += src[i];
    }
  }
  return out;
}

async function renderChunk(b0, b1, sampleRate, rnd) {
  const beat = 60 / DEMO_BPM;
  const bar = beat * 4;
  const step = beat / 4;
  const dur = (b1 - b0) * bar + TAIL;
  const ctx = new OfflineAudioContext(2, Math.ceil(dur * sampleRate), sampleRate);

  const master = ctx.createGain();
  master.gain.value = 0.8;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4;
  master.connect(comp); comp.connect(ctx.destination);

  // shared noise
  const nb = ctx.createBuffer(1, sampleRate, sampleRate);
  const nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = rnd() * 2 - 1;
  const noise = (t, len) => {
    const n = ctx.createBufferSource();
    n.buffer = nb; n.loop = true;
    n.start(t, rnd() * 0.5); n.stop(t + len);
    return n;
  };

  const kick = (t, g = 1) => {
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    v.gain.setValueAtTime(g, t);
    v.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    o.connect(v); v.connect(master); o.start(t); o.stop(t + 0.45);
  };
  const clap = (t, g = 0.5) => {
    const n = noise(t, 0.25), f = ctx.createBiquadFilter(), v = ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = 0.9;
    v.gain.setValueAtTime(g, t);
    v.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    n.connect(f); f.connect(v); v.connect(master);
  };
  const hat = (t, open, g = 0.18) => {
    const len = open ? 0.2 : 0.045;
    const n = noise(t, len + 0.02), f = ctx.createBiquadFilter(), v = ctx.createGain();
    f.type = 'highpass'; f.frequency.value = 7500;
    v.gain.setValueAtTime(g, t);
    v.gain.exponentialRampToValueAtTime(0.001, t + len);
    n.connect(f); f.connect(v); v.connect(master);
  };
  const acid = (t, midi, len, accent) => {
    const freq = 440 * 2 ** ((midi - 69) / 12);
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), v = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = freq;
    f.type = 'lowpass'; f.Q.value = 16;
    const base = 260 + (accent ? 300 : 0);
    f.frequency.setValueAtTime(base * 5, t);
    f.frequency.exponentialRampToValueAtTime(base, t + 0.2);
    v.gain.setValueAtTime(0.0001, t);
    v.gain.linearRampToValueAtTime(accent ? 0.42 : 0.3, t + 0.005);
    v.gain.setValueAtTime(accent ? 0.42 : 0.3, t + len * 0.8);
    v.gain.linearRampToValueAtTime(0.0001, t + len);
    o.connect(f); f.connect(v); v.connect(master);
    o.start(t); o.stop(t + len + 0.02);
  };
  const lead = (t, midi, len, g = 0.1) => {
    const freq = 440 * 2 ** ((midi - 69) / 12);
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), v = ctx.createGain();
    o.type = 'square'; o.frequency.value = freq;
    f.type = 'lowpass'; f.frequency.value = 2600; f.Q.value = 3;
    v.gain.setValueAtTime(g, t);
    v.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(f); f.connect(v); v.connect(master);
    o.start(t); o.stop(t + len + 0.02);
  };
  const pad = (t, len, midis) => {
    for (const m of midis) for (const det of [-9, 9]) {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), v = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = 440 * 2 ** ((m - 69) / 12); o.detune.value = det;
      f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(2200, t + len * 0.8);
      v.gain.setValueAtTime(0.0001, t);
      v.gain.linearRampToValueAtTime(0.035, t + len * 0.5);
      v.gain.linearRampToValueAtTime(0.0001, t + len);
      o.connect(f); f.connect(v); v.connect(master);
      o.start(t); o.stop(t + len + 0.05);
    }
  };
  const riser = (t, len) => {
    const n = noise(t, len), f = ctx.createBiquadFilter(), v = ctx.createGain();
    f.type = 'bandpass'; f.Q.value = 2;
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(9000, t + len);
    v.gain.setValueAtTime(0.0001, t);
    v.gain.linearRampToValueAtTime(0.35, t + len);
    n.connect(f); f.connect(v); v.connect(master);
  };

  // A minor, 303-ish line (null = rest). Offsets from A1 (midi 33).
  const ROOT = 33;
  const line = [0, null, 0, 12, null, 0, 3, null, 0, null, 12, 0, 7, null, 5, 10];
  const accents = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1];
  const arpNotes = [57, 60, 64, 67, 69, 67, 64, 60, 57, 60, 64, 72, 69, 67, 64, 60];
  const chords = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59]];

  for (let b = b0; b < b1; b++) {
    const t0 = (b - b0) * bar;
    const sec = b < 8 ? 'intro' : b < 16 ? 'build' : b < 32 ? 'dropA' : b < 40 ? 'break' : b < 56 ? 'dropB' : 'outro';
    const fade = sec === 'outro' ? 1 - (b - 56) / 9 : 1;

    // drums
    if (sec !== 'break') {
      for (let k = 0; k < 4; k++) kick(t0 + k * beat, 0.95 * fade);
    } else if (b >= 38) {
      for (let k = 0; k < 4; k++) kick(t0 + k * beat, 0.5 + 0.1 * k);
    }
    if (sec === 'dropA' || sec === 'dropB') { clap(t0 + beat, 0.5); clap(t0 + beat * 3, 0.5); }
    if (sec === 'build' && b >= 14) for (let k = 0; k < 16; k++) clap(t0 + k * step, 0.12 + 0.03 * k + (b - 14) * 0.2);
    const hatSteps = sec === 'intro' ? [2, 6, 10, 14] : sec === 'break' ? [] : [...Array(16).keys()];
    for (const k of hatSteps) hat(t0 + k * step, k % 4 === 2, (k % 4 === 2 ? 0.2 : 0.09) * fade);

    // acid bass
    const bassOn = sec === 'build' || sec === 'dropA' || sec === 'dropB' || (sec === 'intro' && b >= 4) || (sec === 'outro' && b < 60);
    if (bassOn) {
      for (let k = 0; k < 16; k++) {
        if (line[k] === null) continue;
        if (sec === 'intro' && k % 4 !== 2) continue;
        const shift = (Math.floor(b / 4) % 4 === 3 && sec !== 'intro') ? 3 : 0;
        acid(t0 + k * step, ROOT + line[k] + shift, step * (k % 4 === 3 ? 1.6 : 0.9), accents[k]);
      }
    }
    // lead arp
    if (sec === 'dropA' || sec === 'dropB' || (sec === 'break' && b >= 34)) {
      const oct = sec === 'dropB' ? 12 : 0;
      for (let k = 0; k < 16; k++) {
        if (sec === 'dropA' && (k % 2) && b % 4 < 2) continue;
        lead(t0 + k * step, arpNotes[k] + oct, step * 1.5, 0.07);
      }
    }
    // pads
    if (sec === 'break' || sec === 'build' || b % 8 === 0) pad(t0, bar * 2, chords[Math.floor(b / 2) % 4]);
    // risers
    if (b === 14 || b === 38) riser(t0, bar * 2);
  }

  const buf = await ctx.startRendering();
  return buf;
}
