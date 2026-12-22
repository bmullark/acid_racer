/**
 * Builds the Web Audio node graph. Returns a plain object of named nodes.
 *
 *   song -> musicGain -> musicVolume -> highpass -> lowpass -> level -> master -> compressor -> out
 *                                                       \-> echoSend -> delay(feedback) -> master
 *   synth effects (scrape, rivals, tension, riser, one-shots) -> fx -> master
 *   the boost sound and the wind -> boostBus -> fx
 *
 * The reactive layer (reactiveMix.js) moves the filter / gain parameters. The player's volume
 * settings (app/soundSettings.js) set musicVolume, fx and boostBus; nothing else changes after construction.
 */
const RIVAL_VOICES = 4;
export const FX_LEVEL = 0.45;         // the effects bus at full volume, well under the music: at 0.7 the engines and one-shots muddied the song

export function buildGraph(ctx, beatDur) {
  const filter = (type, freq = 1000, q = 0.7) => {
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    return f;
  };
  const gain = (value) => { const g = ctx.createGain(); g.gain.value = value; return g; };

  const master = gain(0.85);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12; comp.ratio.value = 4;
  master.connect(comp); comp.connect(ctx.destination);

  // music path
  const musicGain = ctx.createGain();
  const hp = filter('highpass', 25);
  const lp = filter('lowpass', 20000);
  const level = ctx.createGain();
  const musicVolume = gain(1);
  musicGain.connect(musicVolume); musicVolume.connect(hp); hp.connect(lp); lp.connect(level); level.connect(master);

  // beat-synced echo, fed from the filtered music
  const echoSend = gain(0.08);
  const delay = ctx.createDelay(2); delay.delayTime.value = beatDur * 0.75;
  const feedback = gain(0.45);
  const echoTone = filter('lowpass', 3500);
  lp.connect(echoSend); echoSend.connect(delay);
  delay.connect(echoTone); echoTone.connect(feedback); feedback.connect(delay);
  echoTone.connect(master);

  // sound effects bus
  const fx = gain(FX_LEVEL);
  fx.connect(master);                                   // no echo on effects: the song's own echo is enough, and echoed engines smear it
  const boostBus = gain(1);
  boostBus.connect(fx);

  // shared noise
  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const noise = noiseBuf.getChannelData(0);
  for (let i = 0; i < noise.length; i++) noise[i] = Math.random() * 2 - 1;
  const loopNoise = () => { const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true; n.start(); return n; };

  const wind = { filter: filter('bandpass', 800, 0.8), gain: gain(0) };
  loopNoise().connect(wind.filter); wind.filter.connect(wind.gain); wind.gain.connect(boostBus);

  const scrape = { filter: filter('bandpass', 2400, 3), gain: gain(0) };
  loopNoise().connect(scrape.filter); scrape.filter.connect(scrape.gain); scrape.gain.connect(fx);

  const riser = { filter: filter('bandpass', 500, 3), gain: gain(0) };
  loopNoise().connect(riser.filter); riser.filter.connect(riser.gain); riser.gain.connect(fx);

  return {
    master, musicGain, musicVolume, hp, lp, level, echoSend, delay, fx, boostBus, noiseBuf,
    wind, scrape, riser,
    rivals: Array.from({ length: RIVAL_VOICES }, () => buildRivalVoice(ctx, filter, fx)),
    tension: buildTensionVoice(ctx, filter, fx),
  };
}

/**
 * A rival's engine: detuned saw + sub square through a low-pass, panned by lateral offset. A high-pass keeps it
 * out of the song's kick and bass (the sub square sat at 35-75 Hz, right on top of them).
 */
function buildRivalVoice(ctx, filter, fx) {
  const saw = ctx.createOscillator(); saw.type = 'sawtooth'; saw.frequency.value = 90;
  const sub = ctx.createOscillator(); sub.type = 'square'; sub.frequency.value = 45;
  const f = filter('lowpass', 700, 1.2);
  const clear = filter('highpass', 160);
  const g = ctx.createGain(); g.gain.value = 0;
  const pan = ctx.createStereoPanner();
  saw.connect(f); sub.connect(f); f.connect(clear); clear.connect(g); g.connect(pan); pan.connect(fx);
  saw.start(); sub.start();
  return { saw, sub, filter: f, gain: g, pan };
}

/** The rising tension tone: a band-passed saw with a tremolo that speeds up with tension. */
function buildTensionVoice(ctx, filter, fx) {
  const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 400;
  const f = filter('bandpass', 900, 6);
  const gain = ctx.createGain(); gain.gain.value = 0;
  const tremolo = ctx.createOscillator(); tremolo.type = 'sine'; tremolo.frequency.value = 6;
  const tremoloDepth = ctx.createGain(); tremoloDepth.gain.value = 0;
  tremolo.connect(tremoloDepth); tremoloDepth.connect(gain.gain);
  osc.connect(f); f.connect(gain); gain.connect(fx);
  osc.start(); tremolo.start();
  return { osc, filter: f, gain, tremolo, tremoloDepth };
}
