import { libraryEntries } from '../app/songLibrary.js';
import { artistOf, listenUrl } from '../app/credits.js';
import { nextStation, tuneInAt } from './radioPlaylist.js';

const RADIO_VOLUME = 0.8;

/**
 * The landing page's radio: library songs in random order, the first one joined at one of its drops
 * (entry points found in the waveform at import), so every visit lands somewhere different and good. It plays through an <audio> element rather than the
 * AudioEngine: that streams the mix instead of decoding all of it, and leaves the engine holding
 * the builder's song (decision 033). Browsers allow sound only after a tap or a key press, so until
 * then it is `blocked` and the display shows what is on without playing it.
 */
export class MenuRadio {
  constructor({ entries = libraryEntries, random = Math.random } = {}) {
    this.entries = entries;
    this.random = random;
    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.audio.volume = RADIO_VOLUME;           // until setVolume() hands over the player's music setting
    this.on = false;
    this.blocked = false;
    this.now = null;                   // { id, title, artist, href }
    this.failures = 0;
    this.listeners = new Set();
    this.audio.addEventListener('ended', () => this.tune({ fromStart: true }));
    this.audio.addEventListener('playing', () => { this.failures = 0; this.emit(); });
    this.audio.addEventListener('pause', () => this.emit());
    this.audio.addEventListener('error', () => { if (++this.failures < this.entries().length) this.tune({ fromStart: true }); });
    const unlock = () => { if (this.on && this.audio.paused) this.resume(); };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  get playing() { return !this.audio.paused; }

  /** The player's music volume, 0..1 (app/soundSettings.js). */
  setVolume(music) { this.audio.volume = RADIO_VOLUME * music; }

  /** Play while the menu is showing, stop when it is not. The first time on picks the first song. */
  setOn(on) {
    this.on = on;
    if (!on) this.audio.pause();
    else if (!this.now) this.tune();
    else this.resume();
  }

  /** Change to another random song: from its start, or (the first) from a random point in it. */
  async tune({ fromStart = false } = {}) {
    const entry = nextStation(this.entries(), this.now?.id, this.random);
    if (!entry) return;
    this.now = { id: entry.id, title: entry.name, artist: artistOf(entry), href: listenUrl(entry) };
    this.emit();
    try {
      const meta = await (await fetch(`songs/${entry.id}/song.json`)).json();
      if (this.now.id !== entry.id) return;
      const ready = new Promise((resolve) => this.audio.addEventListener('loadedmetadata', resolve, { once: true }));
      this.audio.src = `songs/${entry.id}/${meta.audio}`;
      await ready;
      if (!fromStart) this.audio.currentTime = tuneInAt(this.audio.duration, this.random, meta.radio);
      if (this.on) this.resume();
    } catch (e) { console.error('radio could not tune in', e); }
  }

  resume() {
    if (!this.audio.src) return;
    this.audio.play().then(() => { this.blocked = false; this.emit(); }, (e) => {
      if (e.name === 'NotAllowedError') { this.blocked = true; this.emit(); }
    });
  }

  emit() { for (const fn of this.listeners) fn(this); }

  /** Call `fn` with the radio now and on every change; returns the unsubscribe. */
  watch(fn) {
    this.listeners.add(fn);
    fn(this);
    return () => this.listeners.delete(fn);
  }
}
