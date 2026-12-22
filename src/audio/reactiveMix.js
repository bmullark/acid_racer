import { clamp, lerp, smooth } from '../util/math.js';

const AIR_CUT = 2400;      // low-pass the song dives to in the air
const FLOOR = 380;         // the lowest the song is ever muffled to by air or zones (a crash can go lower)
const NEUTRAL = { cut: 20000, hp: 25, echo: 0.08, q: 0.7, gain: 1, wind: 0, windF: 800, scrape: 0, tension: 0, hypeNoise: 0 };

/**
 * The reactive layer: turns the player's game state into smoothed filter / gain
 * parameters and writes them to the graph every frame.
 *
 *   air time   -> low-pass dives (muffled in the air, snaps open on landing)
 *   boost      -> high-pass riser
 *   crash      -> low-pass dive + level dip
 *   wall ride  -> resonant low-pass sweep locked to the tempo
 *   zones      -> tunnel / echo / wormhole / riser treatments
 *   rivals     -> Doppler'd, panned engine voices + a tension tone
 *
 * `params` holds the *current* smoothed values; sound effects nudge them too.
 */
export class ReactiveMix {
  constructor() {
    this.params = { ...NEUTRAL, rivals: [0, 0, 0, 0] };
  }

  reset() { Object.assign(this.params, NEUTRAL, { rivals: [0, 0, 0, 0] }); }

  /**
   * @param {number} dt seconds
   * @param {object} s game state: { speed01, boost, airTime, air, crash, wall, scrape, zone, zoneT, vs, rivals:[{ds,dx,vs}] }
   * @param {{ctx, graph, bpm}} env
   */
  update(dt, s, env) {
    dt = Math.min(dt, 0.1);
    this.updateLowpass(dt, s, env);
    this.updateHighpass(dt, s);
    this.updateEchoAndLevel(dt, s);
    this.updateNoises(dt, s, env.graph);
    this.updateRivals(dt, s, env);
    this.apply(env.graph, true);
  }

  updateLowpass(dt, s, { ctx, bpm }) {
    const p = this.params;
    // The muffling effects do not stack: a tunnel and a jump together would push the song down to ~80 Hz and
    // silence it. Whichever muffles most wins, and nothing but a crash takes the song below FLOOR.
    const air = Math.log(AIR_CUT / 20000) * clamp(s.airTime / 0.7, 0, 1) * (s.air ? 1 : 0);
    let zone = 0;
    if (s.zone === 'tunnel') zone = Math.log(650 / 20000);
    if (s.zone === 'worm') zone = Math.log(lerp(380, 7000, clamp(s.zoneT, 0, 1) ** 1.6) / 20000);   // sweeps open towards the exit
    let logCut = Math.log(20000) + Math.max(Math.log(FLOOR / 20000), Math.min(air, zone));
    logCut += Math.log(450 / 20000) * clamp(s.crash, 0, 1);
    let q = 0.7;
    if (s.wall > 0.05) {
      const sweep = 0.5 + 0.5 * Math.sin(ctx.currentTime * 2 * Math.PI * (bpm / 60) / 2);
      logCut += Math.log(lerp(1, lerp(0.08, 0.35, sweep), s.wall));
      q = lerp(0.7, 7, s.wall);
    }
    const target = Math.exp(logCut);
    // opening is quick (the "snap"), closing a touch slower
    p.cut = Math.exp(smooth(Math.log(p.cut), Math.log(target), dt, target < p.cut ? 0.08 : 0.12));
    p.q = smooth(p.q, q, dt, 0.1);
  }

  updateHighpass(dt, s) {
    const p = this.params;
    let target = 25;
    if (s.boost > 0.6) target += 110 * ((s.boost - 0.6) / 0.4) ** 2;      // a hint of lift, not a thinning
    target += 180 * p.tension;
    if (s.zone === 'hype') target += 1800 * s.zoneT ** 2.5;
    p.hp = Math.exp(smooth(Math.log(p.hp), Math.log(target), dt, target < p.hp ? 0.2 : 0.06));
  }

  updateEchoAndLevel(dt, s) {
    const p = this.params;
    let echo = 0.08 + s.boost * 0.12 + s.crash * 0.3;
    if (s.zone === 'echo') echo = 0.62;
    if (s.zone === 'worm') echo = 0.5;
    p.echo = smooth(p.echo, echo, dt, 0.15);
    p.gain = smooth(p.gain, (1 - 0.35 * clamp(s.crash, 0, 1)) * (1 + 0.08 * s.speed01), dt, 0.1);
  }

  updateNoises(dt, s, graph) {
    const p = this.params;
    p.wind = smooth(p.wind, 0.015 + 0.14 * s.speed01 ** 2 + 0.1 * s.boost, dt, 0.15);
    p.windF = smooth(p.windF, 500 + 2800 * s.speed01 + 1500 * s.boost, dt, 0.2);
    p.scrape = smooth(p.scrape, s.scrape * 0.28, dt, 0.05);
    const rising = s.zone === 'hype' || s.zone === 'worm';
    const level = s.zone === 'worm' ? 0.04 + 0.2 * s.zoneT : 0.1 + 0.28 * s.zoneT;
    p.hypeNoise = smooth(p.hypeNoise, rising ? level : 0, dt, 0.1);
    graph.riser.filter.frequency.value = 400 * 2 ** (rising ? 5 * s.zoneT : 0);
  }

  /** Rival engines (Doppler + pan by position) and the tension they create. */
  updateRivals(dt, s, { ctx, graph }) {
    const p = this.params;
    let tension = 0;
    graph.rivals.forEach((voice, i) => {
      const r = (s.rivals || [])[i];
      let level = 0;
      if (r) {
        const dist = Math.hypot(r.ds, r.dx * 1.5);
        const prox = clamp(1 - dist / 50, 0, 1);
        level = prox * prox * 0.07;                                         // a presence close by, never louder than the song
        const closing = r.ds < 0 ? r.vs - s.vs : s.vs - r.vs;                // + = getting closer
        const freq = (70 + 30 * (r.vs / 20)) * (1 + clamp(closing / 120, -0.25, 0.25));
        const t = ctx.currentTime;
        voice.saw.frequency.setTargetAtTime(freq, t, 0.05);
        voice.sub.frequency.setTargetAtTime(freq * 0.5, t, 0.05);
        voice.filter.frequency.setTargetAtTime(400 + 900 * prox, t, 0.05);
        voice.pan.pan.setTargetAtTime(clamp(r.dx / 10, -1, 1), t, 0.05);
        tension = Math.max(tension, r.ds < 6 ? prox : prox * 0.45);          // being chased hurts more than chasing
      }
      p.rivals[i] = smooth(p.rivals[i], level, dt, 0.08);
      voice.gain.gain.value = p.rivals[i];
    });
    p.tension = smooth(p.tension, tension, dt, tension > p.tension ? 0.25 : 0.7);
    const t = graph.tension;
    t.osc.frequency.value = 330 + 900 * p.tension ** 1.5;
    t.filter.frequency.value = 600 + 1800 * p.tension;
    t.tremolo.frequency.value = 5 + 11 * p.tension;
    t.gain.gain.value = 0.02 * p.tension;
    t.tremoloDepth.gain.value = 0.017 * p.tension;
  }

  /** Write the current parameter values to the audio nodes. */
  apply(graph, playing) {
    const p = this.params;
    graph.lp.frequency.value = p.cut;
    graph.lp.Q.value = p.q;
    graph.hp.frequency.value = p.hp;
    graph.echoSend.gain.value = p.echo;
    graph.level.gain.value = p.gain;
    graph.wind.gain.gain.value = p.wind;
    graph.wind.filter.frequency.value = p.windF;
    graph.scrape.gain.gain.value = p.scrape;
    graph.riser.gain.gain.value = p.hypeNoise;
    if (!playing) {
      graph.tension.gain.gain.value = 0;
      graph.rivals.forEach((r) => { r.gain.gain.value = 0; });
    }
  }
}
