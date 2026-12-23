import { analyze } from './analysis.js';
import { renderDemo, DEMO_BPM } from './demo.js';
import { buildGraph, FX_LEVEL } from './graph.js';
import { ReactiveMix } from './reactiveMix.js';
import { SoundEffects } from './soundEffects.js';

/**
 * The audio facade the rest of the game talks to.
 *
 *   engine.sfx   - one-shot effects (boost, crash, ...)
 *   engine.mix   - the reactive filter layer (see reactiveMix.js)
 *   engine.song  - the loaded song: { name, buffer, bpm, offset, peaks, drops, duration, cues, id }
 *
 * It owns the AudioContext, song loading and the transport (play / stop / song time).
 */
const GRID_GRACE = 0.04;      // seconds after a grid line that still counts as "on" it

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.graph = null;
    this.song = null;
    this.samples = {};              // one-shot samples from the song, by cue kind ('drink' ...)
    this.src = null;
    this.startedAt = 0;
    this.startOffset = 0;
    this.playing = false;
    this.listeners = new Set();
    this.volumes = { music: 1, effects: 1, boost: 1 };
    this.mix = new ReactiveMix();
    this.sfx = new SoundEffects(() => this.ctx, () => this.graph, this.mix.params, { samples: () => this.samples, grid: (beats) => this.secondsToGrid(beats), clock: () => ({ beat: this.playing ? this.songBeat() : null, beatSeconds: this.beatDur }) });
  }

  /** Current smoothed mix parameters (also handy in the console). */
  get v() { return this.mix.params; }
  get bpm() { return this.song ? this.song.bpm : 120; }
  get beatDur() { return 60 / this.bpm; }

  // ---------------------------------------------------------------- loading
  async loadArrayBuffer(data, name, known = null) {
    const buffer = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(data);
    this.setSong(buffer, name, known);
    return this.song;
  }

  async loadDemo() {
    const buffer = await renderDemo(44100);
    this.setSong(buffer, 'ACID DEMO (built-in)', { bpm: DEMO_BPM, offset: 0 });   // tempo is known exactly
    return this.song;
  }

  /** `known` ({bpm, offset, cues, id, finishBeat}) overrides detection for songs whose tempo is certain; finishBeat is where a library song's race ends (its outro starts). */
  setSong(buffer, name, known = null) {
    this.stop();
    const analysis = analyze(buffer);
    if (known) { analysis.bpm = known.bpm; analysis.offset = known.offset ?? 0; }
    this.samples = {};
    this.song = { name, buffer, ...analysis, detectedBpm: analysis.bpm, cues: known?.cues || [], id: known?.id || null, finishBeat: known?.finishBeat ?? null };
    this.listeners.forEach((fn) => fn(this.song));
  }

  /** Subscribe to song changes (called immediately if a song is already loaded). */
  onSong(fn) { this.listeners.add(fn); if (this.song) fn(this.song); }

  /** Decode a one-shot sample (e.g. the song's own "drink" vocal) so gameplay can retrigger it. */
  async addSample(name, arrayBuffer) {
    this.ensure();
    this.samples[name] = await this.ctx.decodeAudioData(arrayBuffer);
  }

  /** Forget every sample (the previous song's drink / boost) before loading a new song's. */
  clearSamples() { this.samples = {}; }

  /** Seconds until the song's next 16th-note line, so one-shots can land on the grid (0 when no song is playing). */
  secondsToGrid(gridBeats = 0.25) {
    if (!this.playing) return 0;
    const beat = this.songBeat();
    const since = (beat - Math.floor(beat / gridBeats) * gridBeats) * this.beatDur;
    if (since < GRID_GRACE) return 0;                              // just after a grid line: that already feels on the beat
    return Math.max(0, (Math.ceil(beat / gridBeats) * gridBeats - beat) * this.beatDur);
  }

  /** Play a song sample straight to the master bus so it cuts through the music filters. */
  playSample(name, gain = 1) {
    const buffer = this.samples[name];
    if (!buffer || !this.ctx) return;
    const src = this.ctx.createBufferSource(); src.buffer = buffer;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(g); g.connect(this.graph.master);
    src.start();
  }

  // ---------------------------------------------------------------- context
  /** Create (once) and resume the AudioContext. Must follow a user gesture. */
  ensure() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      this.graph = buildGraph(this.ctx, this.beatDur);
      this.setVolumes(this.volumes, { now: true });
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  /** The player's volume settings, 0..1 each: { music, effects, boost } (app/soundSettings.js). */
  setVolumes(volumes, { now = false } = {}) {
    this.volumes = { ...this.volumes, ...volumes };
    if (!this.graph) return;
    const t = this.ctx.currentTime, { music, effects, boost } = this.volumes;
    // a fresh graph takes the settings at once (a ramp would not move while the context waits for a gesture); a slider glides
    const set = (param, value) => { if (now) param.value = value; else param.setTargetAtTime(value, t, 0.03); };
    set(this.graph.musicVolume.gain, music);
    set(this.graph.fx.gain, FX_LEVEL * effects);
    set(this.graph.boostBus.gain, boost);
  }

  // ---------------------------------------------------------------- transport
  play(offset = 0, { loop = false } = {}) {
    if (!this.song) return;
    this.ensure();
    this.stop();
    const g = this.graph;
    const src = this.ctx.createBufferSource();
    src.buffer = this.song.buffer;
    src.loop = loop;
    src.connect(g.musicGain);
    g.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
    g.musicGain.gain.setValueAtTime(1, this.ctx.currentTime);
    g.delay.delayTime.value = this.beatDur * 0.75;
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
    if (this.ctx) { this.mix.reset(); this.mix.apply(this.graph, false); }
  }

  /** Let a looping song play on to its end and stop there, instead of going round again. */
  playOut() {
    if (this.src) this.src.loop = false;
  }

  /**
   * Crossfade a playing song forward (or round) to the bar of `beat`, at the same place inside the bar, so the
   * groove carries straight on; then it plays out to its end. The race uses it to put the outro on the finish line.
   */
  skipTo(beat) {
    if (!this.song || !this.playing) return;
    const { ctx, graph } = this, now = ctx.currentTime, fade = this.beatDur;
    const inBar = ((this.songBeat() % 4) + 4) % 4;
    const at = this.song.offset + (Math.floor(beat / 4) * 4 + inBar) * this.beatDur;
    const old = this.src, out = ctx.createGain();
    old.onended = null;
    old.disconnect(); old.connect(out); out.connect(graph.musicGain);
    out.gain.setValueAtTime(1, now); out.gain.linearRampToValueAtTime(0, now + fade);
    old.stop(now + fade + 0.05);
    const src = ctx.createBufferSource(), fadeIn = ctx.createGain();
    src.buffer = this.song.buffer;
    src.connect(fadeIn); fadeIn.connect(graph.musicGain);
    fadeIn.gain.setValueAtTime(0, now); fadeIn.gain.linearRampToValueAtTime(1, now + fade);
    src.start(now, at);
    this.src = src;
    this.startedAt = now;
    this.startOffset = at;
    src.onended = () => { if (this.src === src) this.playing = false; };
  }

  /** Seconds into the song (loop aware). */
  songTime() {
    if (!this.ctx || !this.playing) return this.startOffset || 0;
    let t = this.startOffset + (this.ctx.currentTime - this.startedAt);
    if (this.song) t %= this.song.duration;               // still right after playOut() stops a song that already went round
    return t;
  }

  /** Song position in beats (0 = first beat). */
  songBeat() {
    return this.song ? ((this.songTime() - this.song.offset) * this.song.bpm) / 60 : 0;
  }

  /** 0..1 position inside the current beat (drives the visual pulse). */
  beatPhase() {
    const b = this.songBeat();
    return ((b % 1) + 1) % 1;
  }

  // ---------------------------------------------------------------- per-frame
  /** Feed the game state to the reactive mix. See ReactiveMix.update for the shape. */
  update(dt, state) {
    if (!this.ctx) return;
    if (!this.playing) { this.mix.apply(this.graph, false); return; }
    this.mix.update(dt, state, { ctx: this.ctx, graph: this.graph, bpm: this.bpm });
  }
}
