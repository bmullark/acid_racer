import { clamp } from '../util/math.js';

/**
 * Synthesised one-shot sound effects. Each one also gives the music mix a quick
 * nudge (a filter snap) through `mix.params`, so hits feel part of the song.
 */
export class SoundEffects {
  /** @param {() => AudioContext|null} getCtx  @param {() => object|null} getGraph  @param {object} params reactive mix params */
  constructor(getCtx, getGraph, params) {
    this.getCtx = getCtx; this.getGraph = getGraph; this.params = params;
  }

  get ctx() { return this.getCtx(); }
  get graph() { return this.getGraph(); }

  // ---------------------------------------------------------------- primitives
  envelope(node, t, peak, attack, decay) {
    node.gain.cancelScheduledValues(t);
    node.gain.setValueAtTime(0.0001, t);
    node.gain.linearRampToValueAtTime(peak, t + attack);
    node.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  noiseBurst(t, dur, type, f0, f1, peak) {
    const { ctx, graph } = this;
    const n = ctx.createBufferSource(); n.buffer = graph.noiseBuf; n.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = 1.5;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); this.envelope(g, t, peak, Math.min(0.02, dur / 4), dur);
    n.connect(f); f.connect(g); g.connect(graph.fx);
    n.start(t); n.stop(t + dur + 0.1);
  }

  tone(t, type, f0, f1, dur, peak) {
    const { ctx, graph } = this;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); this.envelope(g, t, peak, 0.005, dur);
    o.connect(g); g.connect(graph.fx);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // ---------------------------------------------------------------- the effects
  boost() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noiseBurst(t, 0.7, 'bandpass', 400, 7000, 0.5);
    this.tone(t, 'sawtooth', 110, 440, 0.35, 0.25);
    this.tone(t, 'sine', 70, 35, 0.4, 0.5);
    this.params.hp = Math.max(this.params.hp, 380);          // thin the mix for an instant, then open back up
  }

  crash(strength = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noiseBurst(t, 0.6, 'lowpass', 6000, 200, 0.8 * strength);
    this.tone(t, 'sine', 140, 28, 0.5, 0.9 * strength);
    this.tone(t, 'square', 90, 30, 0.25, 0.25 * strength);
    this.params.cut = Math.min(this.params.cut, 350);
  }

  bump() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noiseBurst(t, 0.12, 'bandpass', 2500, 900, 0.25);
    this.tone(t, 'triangle', 200, 80, 0.12, 0.3);
  }

  land(strength = 0.5) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, k = clamp(strength, 0.2, 1);
    this.tone(t, 'sine', 110, 40, 0.28, k);
    this.noiseBurst(t, 0.2, 'lowpass', 3000, 300, 0.25 * k);
    this.params.cut = Math.min(this.params.cut, 3000);      // snap open from the airborne muffle
  }

  trick(spins = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 4 + spins * 2; i++) this.tone(t + i * 0.055, 'square', 600 * 2 ** (i / 6), 1200 * 2 ** (i / 6), 0.09, 0.13);
    this.boost();
  }

  blip(freq = 880, dur = 0.18, peak = 0.3) {
    if (this.ctx) this.tone(this.ctx.currentTime, 'square', freq, freq, dur, peak);
  }

  /** The pint exhaust: a wet, rolling rumble that sweeps down. */
  exhaust() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noiseBurst(t, 0.9, 'lowpass', 3200, 140, 0.7);
    this.tone(t, 'sawtooth', 90, 38, 0.6, 0.45);
    this.tone(t + 0.05, 'square', 60, 28, 0.5, 0.25);
  }

  /** Entering a portal: a rising whoosh. */
  warp() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noiseBurst(t, 0.8, 'bandpass', 300, 9000, 0.5);
    this.tone(t, 'sine', 180, 1600, 0.6, 0.35);
    this.tone(t + 0.1, 'triangle', 90, 800, 0.5, 0.25);
  }

  /** Something slowed you down. */
  slowed() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(t, 'sawtooth', 400, 70, 0.5, 0.35);
    this.params.cut = Math.min(this.params.cut, 600);
  }

  finishFanfare() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523, 659, 784, 1047].forEach((f, i) => this.tone(t + i * 0.09, 'square', f, f, 0.5, 0.18));
  }
}
