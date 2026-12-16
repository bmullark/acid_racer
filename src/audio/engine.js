import { analyze } from './analysis.js';
import { renderDemo, DEMO_BPM } from './demo.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sm = (cur, target, dt, tau) => cur + (target - cur) * (1 - Math.exp(-dt / tau));
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Music + reactive layer.
 *
 *   song -> musicGain -> highpass -> lowpass -> master
 *                                        \-> echo send -> delay(fb) -> master
 *   synth FX (boost / crash / rivals / wind / scrape) -> fxGain -> master
 *
 * Gameplay drives the filters: air time muffles the mix, boosts flick a
 * high-pass riser, crashes dive the low-pass, rivals add Doppler engines and a
 * rising tension tone, builder "zones" apply tunnel / echo / riser treatments.
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.song = null;           // { name, buffer, bpm, offset, peaks, drops, duration, detectedBpm }
    this.src = null;
    this.startedAt = 0;
    this.startOffset = 0;
    this.playing = false;
    this.listeners = new Set();
    this.v = { cut: 20000, hp: 25, echo: 0.08, q: 0.7, gain: 1, wind: 0, windF: 800, scrape: 0, tension: 0, rivals: [0, 0, 0, 0], hypeNoise: 0 };
  }

  // ---------------------------------------------------------------- loading
  async loadArrayBuffer(data, name, known = null) {
    const off = new OfflineAudioContext(2, 1, 44100);
    const buffer = await off.decodeAudioData(data);
    this.setSong(buffer, name, known);
    return this.song;
  }

  async loadDemo() {
    const buffer = await renderDemo(44100);
    this.setSong(buffer, 'ACID DEMO (built-in)', { bpm: DEMO_BPM, offset: 0 });   // tempo is known exactly
    return this.song;
  }

  setSong(buffer, name, known = null) {
    this.stop();
    const a = analyze(buffer);
    if (known) { a.bpm = known.bpm; a.offset = known.offset ?? 0; }
    this.samples = {};
    this.song = { name, buffer, ...a, detectedBpm: a.bpm, cues: known?.cues || [], id: known?.id || null };
    this.listeners.forEach((fn) => fn(this.song));
  }

  /** Decode a one-shot sample (e.g. the song's own "drink" vocal) so gameplay can retrigger it. */
  async addSample(name, arrayBuffer) {
    this.ensure();
    this.samples[name] = await this.ctx.decodeAudioData(arrayBuffer);
  }

  /** Fire a song sample straight to the master bus (it should cut through the music filters). */
  playSample(name, gain = 1) {
    const buf = this.samples && this.samples[name];
    if (!buf || !this.ctx) return;
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(g); g.connect(this.master);
    src.start();
  }

  onSong(fn) { this.listeners.add(fn); if (this.song) fn(this.song); }

  get bpm() { return this.song ? this.song.bpm : 120; }
  get beatDur() { return 60 / this.bpm; }

  // ---------------------------------------------------------------- graph
  ensure() {
    if (!this.ctx) this.build();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  build() {
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }));
    const mk = (type) => ctx.createBiquadFilter();
    this.master = ctx.createGain(); this.master.gain.value = 0.85;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(ctx.destination);

    this.musicGain = ctx.createGain();
    this.hp = mk(); this.hp.type = 'highpass'; this.hp.frequency.value = 25; this.hp.Q.value = 0.7;
    this.lp = mk(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.Q.value = 0.7;
    this.level = ctx.createGain();
    this.musicGain.connect(this.hp); this.hp.connect(this.lp); this.lp.connect(this.level); this.level.connect(this.master);

    this.echoSend = ctx.createGain(); this.echoSend.gain.value = 0.08;
    this.delay = ctx.createDelay(2); this.delay.delayTime.value = this.beatDur * 0.75;
    this.fb = ctx.createGain(); this.fb.gain.value = 0.45;
    const echoTone = mk(); echoTone.type = 'lowpass'; echoTone.frequency.value = 3500;
    this.lp.connect(this.echoSend); this.echoSend.connect(this.delay);
    this.delay.connect(echoTone); echoTone.connect(this.fb); this.fb.connect(this.delay);
    echoTone.connect(this.master);

    this.fx = ctx.createGain(); this.fx.gain.value = 0.7;
    this.fx.connect(this.master);
    this.fx.connect(this.echoSend);

    // noise
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    const loopNoise = () => { const n = ctx.createBufferSource(); n.buffer = nb; n.loop = true; n.start(); return n; };

    // wind (speed)
    this.windF = mk(); this.windF.type = 'bandpass'; this.windF.Q.value = 0.8;
    this.windG = ctx.createGain(); this.windG.gain.value = 0;
    loopNoise().connect(this.windF); this.windF.connect(this.windG); this.windG.connect(this.fx);

    // scrape (rails)
    const sf = mk(); sf.type = 'bandpass'; sf.frequency.value = 2400; sf.Q.value = 3;
    this.scrapeG = ctx.createGain(); this.scrapeG.gain.value = 0;
    loopNoise().connect(sf); sf.connect(this.scrapeG); this.scrapeG.connect(this.fx);

    // rival engines
    this.rivalVoices = [];
    for (let i = 0; i < 4; i++) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 90;
      const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = 45;
      const f = mk(); f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 4;
      const g = ctx.createGain(); g.gain.value = 0;
      const p = ctx.createStereoPanner();
      o.connect(f); o2.connect(f); f.connect(g); g.connect(p); p.connect(this.fx);
      o.start(); o2.start();
      this.rivalVoices.push({ o, o2, g, p, f });
    }

    // tension riser (shepard-ish pair)
    this.tensionO = ctx.createOscillator(); this.tensionO.type = 'sawtooth'; this.tensionO.frequency.value = 400;
    const tf = mk(); tf.type = 'bandpass'; tf.Q.value = 6; tf.frequency.value = 900;
    this.tensionG = ctx.createGain(); this.tensionG.gain.value = 0;
    const trem = ctx.createOscillator(); trem.type = 'sine'; trem.frequency.value = 6;
    this.tremG = ctx.createGain(); this.tremG.gain.value = 0;
    trem.connect(this.tremG); this.tremG.connect(this.tensionG.gain);
    this.tensionO.connect(tf); tf.connect(this.tensionG); this.tensionG.connect(this.fx);
    this.tensionO.start(); trem.start();
    this.tensionF = tf; this.trem = trem;

    // riser noise (hype zones)
    this.hypeF = mk(); this.hypeF.type = 'bandpass'; this.hypeF.Q.value = 3; this.hypeF.frequency.value = 500;
    this.hypeG = ctx.createGain(); this.hypeG.gain.value = 0;
    loopNoise().connect(this.hypeF); this.hypeF.connect(this.hypeG); this.hypeG.connect(this.fx);
  }

  // ---------------------------------------------------------------- transport
  play(offset = 0, { loop = false } = {}) {
    if (!this.song) return;
    this.ensure();
    this.stop();
    const src = this.ctx.createBufferSource();
    src.buffer = this.song.buffer;
    src.loop = loop;
    src.connect(this.musicGain);
    this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicGain.gain.setValueAtTime(1, this.ctx.currentTime);
    this.delay.delayTime.value = this.beatDur * 0.75;
    src.start(0, offset);
    this.src = src;
    this.startedAt = this.ctx.currentTime;
    this.startOffset = offset;
    this.playing = true;
    src.onended = () => { if (this.src === src) this.playing = false; };
  }

  stop() {
    if (this.src) { try { this.src.onended = null; this.src.stop(); } catch (e) { /* already stopped */ } this.src = null; }
    this.playing = false;
    if (this.ctx) this.resetFx();
  }

  fadeOut(sec = 2) {
    if (!this.ctx || !this.src) return;
    const t = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(t);
    this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, t);
    this.musicGain.gain.linearRampToValueAtTime(0, t + sec);
  }

  resetFx() {
    const v = this.v;
    Object.assign(v, { cut: 20000, hp: 25, echo: 0.08, q: 0.7, gain: 1, wind: 0, scrape: 0, tension: 0, hypeNoise: 0 });
    this.applyParams();
  }

  /** Seconds into the song (loop aware). */
  songTime() {
    if (!this.ctx || !this.playing) return this.startOffset || 0;
    let t = this.startOffset + (this.ctx.currentTime - this.startedAt);
    if (this.src && this.src.loop && this.song) t %= this.song.duration;
    return t;
  }

  /** 0..1 position inside the current beat (for visual pulse). */
  beatPhase() {
    if (!this.song) return 0;
    const b = ((this.songTime() - this.song.offset) * this.song.bpm) / 60;
    return ((b % 1) + 1) % 1;
  }
  beatIndex() {
    if (!this.song) return 0;
    return Math.floor(((this.songTime() - this.song.offset) * this.song.bpm) / 60);
  }

  // ---------------------------------------------------------------- one shots
  env(node, t, peak, attack, decay) {
    node.gain.cancelScheduledValues(t);
    node.gain.setValueAtTime(0.0001, t);
    node.gain.linearRampToValueAtTime(peak, t + attack);
    node.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  noiseBurst(t, dur, type, f0, f1, peak) {
    const ctx = this.ctx;
    const n = ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = 1.5;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); this.env(g, t, peak, Math.min(0.02, dur / 4), dur);
    n.connect(f); f.connect(g); g.connect(this.fx);
    n.start(t); n.stop(t + dur + 0.1);
  }

  tone(t, type, f0, f1, dur, peak) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); this.env(g, t, peak, 0.005, dur);
    o.connect(g); g.connect(this.fx);
    o.start(t); o.stop(t + dur + 0.05);
  }

  boostHit() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noiseBurst(t, 0.7, 'bandpass', 400, 7000, 0.5);
    this.tone(t, 'sawtooth', 110, 440, 0.35, 0.25);
    this.tone(t, 'sine', 70, 35, 0.4, 0.5);
    this.v.hp = Math.max(this.v.hp, 380);          // thin the mix for an instant, then open back up
  }

  crashHit(strength = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noiseBurst(t, 0.6, 'lowpass', 6000, 200, 0.8 * strength);
    this.tone(t, 'sine', 140, 28, 0.5, 0.9 * strength);
    this.tone(t, 'square', 90, 30, 0.25, 0.25 * strength);
    this.v.cut = Math.min(this.v.cut, 350);
  }

  bumpHit() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noiseBurst(t, 0.12, 'bandpass', 2500, 900, 0.25);
    this.tone(t, 'triangle', 200, 80, 0.12, 0.3);
  }

  landHit(strength = 0.5) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(t, 'sine', 110, 40, 0.28, clamp(strength, 0.2, 1));
    this.noiseBurst(t, 0.2, 'lowpass', 3000, 300, 0.25 * clamp(strength, 0.2, 1));
    this.v.cut = Math.min(this.v.cut, 3000);      // snap open from the airborne muffle
  }

  trickHit(spins = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 4 + spins * 2; i++) this.tone(t + i * 0.055, 'square', 600 * 2 ** (i / 6), 1200 * 2 ** (i / 6), 0.09, 0.13);
    this.boostHit();
  }

  blip(freq = 880, dur = 0.18, peak = 0.3) {
    if (!this.ctx) return;
    this.tone(this.ctx.currentTime, 'square', freq, freq, dur, peak);
  }

  finishFanfare() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523, 659, 784, 1047].forEach((f, i) => this.tone(t + i * 0.09, 'square', f, f, 0.5, 0.18));
  }

  // ---------------------------------------------------------------- per-frame
  /**
   * s: { speed01, boost, airTime, air, crash, wall, scrape, zone, zoneT, tension, rivals:[{ds,dx,vs}], vs }
   */
  update(dt, s) {
    if (!this.ctx || !this.playing) { if (this.ctx) this.applyParams(); return; }
    const v = this.v;
    dt = Math.min(dt, 0.1);

    // ---- low-pass: stack of multiplicative cuts, in the log domain
    let logCut = Math.log(20000);
    const air = clamp(s.airTime / 0.7, 0, 1);
    logCut += Math.log(2400 / 20000) * air * (s.air ? 1 : 0);
    logCut += Math.log(450 / 20000) * clamp(s.crash, 0, 1);
    if (s.zone === 'tunnel') logCut += Math.log(650 / 20000);
    // wormhole: starts muffled and the filter sweeps open towards the exit
    if (s.zone === 'worm') logCut += Math.log(lerp(380, 7000, clamp(s.zoneT, 0, 1) ** 1.6) / 20000);
    let q = 0.7;
    if (s.wall > 0.05) {
      const sweep = 0.5 + 0.5 * Math.sin(this.ctx.currentTime * 2 * Math.PI * (this.bpm / 60) / 2);
      logCut += Math.log(lerp(1, lerp(0.08, 0.35, sweep), s.wall));
      q = lerp(0.7, 7, s.wall);
    }
    const targetCut = Math.exp(logCut);
    // opening is quick (the "snap"), closing is a touch slower
    v.cut = Math.exp(sm(Math.log(v.cut), Math.log(targetCut), dt, targetCut < v.cut ? 0.08 : 0.12));
    v.q = sm(v.q, q, dt, 0.1);

    // ---- high-pass
    let hpT = 25;
    if (s.boost > 0.6) hpT += 380 * ((s.boost - 0.6) / 0.4) ** 2;
    hpT += 180 * v.tension;
    if (s.zone === 'hype') hpT += 1800 * s.zoneT ** 2.5;
    v.hp = Math.exp(sm(Math.log(v.hp), Math.log(hpT), dt, hpT < v.hp ? 0.2 : 0.06));

    // ---- echo send
    let echoT = 0.08 + s.boost * 0.2 + s.crash * 0.3;
    if (s.zone === 'echo') echoT = 0.62;
    if (s.zone === 'worm') echoT = 0.5;
    v.echo = sm(v.echo, echoT, dt, 0.15);

    // ---- music level
    const gT = (1 - 0.35 * clamp(s.crash, 0, 1)) * (1 + 0.08 * s.speed01);
    v.gain = sm(v.gain, gT, dt, 0.1);

    // ---- wind / scrape
    v.wind = sm(v.wind, 0.015 + 0.14 * s.speed01 ** 2 + 0.1 * s.boost, dt, 0.15);
    v.windF = sm(v.windF, 500 + 2800 * s.speed01 + 1500 * s.boost, dt, 0.2);
    v.scrape = sm(v.scrape, s.scrape * 0.28, dt, 0.05);

    // ---- hype noise riser
    const rise = s.zone === 'hype' || s.zone === 'worm';
    v.hypeNoise = sm(v.hypeNoise, rise ? (s.zone === 'worm' ? 0.04 : 0.1) + (s.zone === 'worm' ? 0.2 : 0.28) * s.zoneT : 0, dt, 0.1);
    this.hypeF.frequency.value = 400 * 2 ** (rise ? 5 * s.zoneT : 0);

    // ---- rivals: engines with Doppler, panned by lateral offset
    let tension = 0;
    const rivals = s.rivals || [];
    for (let i = 0; i < this.rivalVoices.length; i++) {
      const rv = this.rivalVoices[i], r = rivals[i];
      let gT2 = 0;
      if (r) {
        const dist = Math.hypot(r.ds, r.dx * 1.5);
        const prox = clamp(1 - dist / 50, 0, 1);
        gT2 = prox * prox * 0.16;
        const closing = r.ds < 0 ? r.vs - s.vs : s.vs - r.vs;     // + = getting closer
        const doppler = 1 + clamp(closing / 120, -0.25, 0.25);
        const f = (70 + 30 * (r.vs / 20)) * doppler;
        rv.o.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.05);
        rv.o2.frequency.setTargetAtTime(f * 0.5, this.ctx.currentTime, 0.05);
        rv.f.frequency.setTargetAtTime(500 + 1200 * prox, this.ctx.currentTime, 0.05);
        rv.p.pan.setTargetAtTime(clamp(r.dx / 10, -1, 1), this.ctx.currentTime, 0.05);
        // being chased hurts more than chasing
        if (r.ds < 6) tension = Math.max(tension, prox);
        else tension = Math.max(tension, prox * 0.45);
      }
      v.rivals[i] = sm(v.rivals[i], gT2, dt, 0.08);
      rv.g.gain.value = v.rivals[i];
    }
    v.tension = sm(v.tension, tension, dt, tension > v.tension ? 0.25 : 0.7);
    this.tensionO.frequency.value = 330 + 900 * v.tension ** 1.5;
    this.tensionF.frequency.value = 600 + 1800 * v.tension;
    this.trem.frequency.value = 5 + 11 * v.tension;
    this.tensionG.gain.value = 0.035 * v.tension;
    this.tremG.gain.value = 0.03 * v.tension;

    this.applyParams();
  }

  applyParams() {
    const v = this.v;
    this.lp.frequency.value = v.cut;
    this.lp.Q.value = v.q;
    this.hp.frequency.value = v.hp;
    this.echoSend.gain.value = v.echo;
    this.level.gain.value = v.gain;
    this.windG.gain.value = v.wind;
    this.windF.frequency.value = v.windF;
    this.scrapeG.gain.value = v.scrape;
    this.hypeG.gain.value = v.hypeNoise;
    if (!this.playing) {
      this.tensionG.gain.value = 0;
      this.rivalVoices.forEach((r) => (r.g.gain.value = 0));
    }
  }
}
