import { clamp } from '../util/math.js';

const BOOST_SAMPLE_GAIN = 0.2;     // the sample is loudness-normalised at import; this tucks it well under the music
const BOOST_COOLDOWN_BEATS = 2;    // boosts come thick and fast on pads and orbs; the sound only answers every couple of beats
const BOOST_MAX_BEATS = 1.5;       // and never rings on longer than this

/**
 * Synthesised one-shot sound effects. Each one also gives the music mix a quick
 * nudge (a filter snap) through `mix.params`, so hits feel part of the song.
 */
export class SoundEffects {
  /**
   * @param {() => AudioContext|null} getCtx  @param {() => object|null} getGraph  @param {object} params reactive mix params
   * @param {{samples: () => object, grid: (beats?: number) => number, clock: () => {beat: number|null, beatSeconds: number}}} [hooks] the song's samples (boost, drink ...), seconds to the next grid line, and the song clock
   */
  constructor(getCtx, getGraph, params, hooks = {}) {
    this.getCtx = getCtx; this.getGraph = getGraph; this.params = params;
    this.hooks = { samples: () => ({}), grid: () => 0, clock: () => ({ beat: null, beatSeconds: 0.5 }), ...hooks };
    this.lastBoostBeat = -99; this.lastBoostTime = -99;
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

  tone(t, type, f0, f1, dur, peak, bus = this.graph.fx) {
    const { ctx } = this;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); this.envelope(g, t, peak, 0.005, dur);
    o.connect(g); g.connect(bus);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // ---------------------------------------------------------------- the effects
  /**
   * The boost. It used to be a loud layer on top of the song; boosts are frequent, so now it is a hint:
   * the song's own `boost` sample (or a soft sine swell) at a low level, landed on the next *beat*, cut
   * to at most a beat and a half, and only every couple of beats. The "feel" of a boost lives in the
   * music instead (the mix opens up - see ReactiveMix). Orbs and taps carry the rhythmic feedback.
   */
  boost() {
    if (!this.ctx) return;
    const { beat, beatSeconds } = this.hooks.clock();
    if (beat !== null && beat - this.lastBoostBeat < BOOST_COOLDOWN_BEATS && beat >= this.lastBoostBeat) return;
    if (beat === null && this.ctx.currentTime - this.lastBoostTime < BOOST_COOLDOWN_BEATS * beatSeconds) return;
    this.lastBoostBeat = beat ?? -99; this.lastBoostTime = this.ctx.currentTime;
    const t = this.ctx.currentTime + this.hooks.grid(1);
    const sample = this.hooks.samples().boost;
    if (sample) this.sampleSwell(sample, t, BOOST_SAMPLE_GAIN, BOOST_MAX_BEATS * beatSeconds);
    else this.softSwell(t);
  }

  /** Play a decoded sample through a gentle low-pass with a soft attack, into the boost bus (inside the effects, so it shares the echo). */
  sampleSwell(buffer, t, peak, maxSeconds) {
    const { ctx, graph } = this;
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4200;
    const g = ctx.createGain();
    const length = Math.min(buffer.duration, maxSeconds);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.08);
    g.gain.setTargetAtTime(0.0001, t + Math.max(0.12, length - 0.4), 0.1);
    src.connect(lp); lp.connect(g); g.connect(graph.boostBus);
    src.start(t); src.stop(t + length + 0.2);
  }

  softSwell(t) {
    this.tone(t, 'sine', 110, 165, 0.5, 0.07, this.graph.boostBus);
  }

  /** A tiny closed-hat style tick for hitting a snare tap. */
  tap() {
    if (!this.ctx) return;
    this.noiseBurst(this.ctx.currentTime, 0.06, 'bandpass', 3500, 5200, 0.07);
  }

  /** A soft scrape of tyres as a drift begins. */
  driftStart() {
    if (!this.ctx) return;
    this.noiseBurst(this.ctx.currentTime, 0.18, 'bandpass', 1800, 900, 0.05);
  }

  /** A drift reaches a charge tier: a small rising chirp, higher each tier. */
  driftTier(tier) {
    if (!this.ctx) return;
    const f = 520 * 2 ** ((tier - 1) / 3);
    this.tone(this.ctx.currentTime, 'triangle', f, f * 1.5, 0.12, 0.07);
  }

  /** A pump on the whoops: a soft thud that climbs with the streak; a dull scrub when it misses. */
  pump(good, streak) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (good) this.tone(t, 'sine', 120 + 25 * streak, 80, 0.16, 0.12);
    else this.noiseBurst(t, 0.12, 'lowpass', 600, 200, 0.06);
  }

  /** A very small bright tick for a hat orb. */
  hat() {
    if (!this.ctx) return;
    this.noiseBurst(this.ctx.currentTime, 0.035, 'highpass', 7000, 9000, 0.05);
  }

  /** A soft low thump for a bass orb. */
  sub() {
    if (!this.ctx) return;
    this.tone(this.ctx.currentTime, 'sine', 70, 42, 0.22, 0.14);
  }

  /** An orb of a surf line, `up` (0..1) the bank: the pitch climbs and falls as you do. */
  surf(up) { this.blip(660 * 2 ** up, 0.06, 0.07); }

  /** A soft pluck at the pitch of the melody note just collected (folded into a comfortable octave). */
  pluck(pitch = 69) {
    if (!this.ctx) return;
    let note = pitch;
    while (note > 81) note -= 12;
    while (note < 57) note += 12;
    const f = 440 * 2 ** ((note - 69) / 12), t = this.ctx.currentTime;
    this.tone(t, 'triangle', f, f * 0.995, 0.28, 0.08);
    this.tone(t, 'sine', f * 2, f * 2, 0.18, 0.025);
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

  /** The orb shot: a bright laser "pew", a fast square zap falling over a detuned saw. `level` is quieter for other racers' shots. */
  laser(level = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone(t, 'square', 2200, 240, 0.13, 0.2 * level);
    this.tone(t, 'sawtooth', 1650, 190, 0.16, 0.1 * level);
    this.tone(t + 0.012, 'sine', 3300, 900, 0.07, 0.08 * level);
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
