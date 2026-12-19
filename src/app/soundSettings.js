/**
 * The player's volume settings: music, effects, and the boost & wind (part of the effects, but the loudest
 * of them, so it has its own control). 0..1 each, kept in localStorage, applied to the audio engine and the
 * menu radio. The boost starts at half: at full it sat on top of the music.
 */
const KEY = 'acid_racer.sound';
export const SOUND_DEFAULTS = { music: 1, effects: 0.8, boost: 0.5 };
export const SOUND_KEYS = Object.keys(SOUND_DEFAULTS);

/** Stored settings, with anything missing or out of range replaced by its default. */
export function readSound(stored) {
  const out = { ...SOUND_DEFAULTS };
  for (const k of SOUND_KEYS) {
    const v = Number(stored?.[k]);
    if (stored?.[k] !== undefined && Number.isFinite(v)) out[k] = Math.min(1, Math.max(0, v));
  }
  return out;
}

export class SoundSettings {
  constructor(app, storage = globalThis.localStorage) {
    this.app = app;
    this.storage = storage;
    let stored = null;
    try { stored = JSON.parse(storage?.getItem(KEY) || 'null'); } catch (e) { stored = null; }
    this.values = readSound(stored);
    this.apply();
  }

  set(key, value) {
    this.values = readSound({ ...this.values, [key]: value });
    try { this.storage?.setItem(KEY, JSON.stringify(this.values)); } catch (e) { /* private mode: the setting lasts this visit */ }
    this.apply();
  }

  apply() {
    this.app.audio.setVolumes(this.values);
    this.app.radio?.setVolume(this.values.music);
  }
}
