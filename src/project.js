import { Track } from './sim/track.js';
import { PIECES, ITEMS } from './sim/pieces.js';
import { ZONES } from './sim/zones.js';
import { STARTER } from './starterTrack.js';
import { DEFAULT_THEME } from './gfx/themes.js';
import { DEFAULT_WEAPON } from './sim/weapons.js';

const STORAGE_KEY = 'acid_racer.project.v1';
const UNDO_LIMIT = 100;

/**
 * The track being built: a name, an ordered list of pieces { type, zone, items },
 * undo/redo, JSON import/export and localStorage autosave.
 * Observers subscribe with onChange; every mutation emits and persists.
 */
export class Project {
  constructor() {
    this.name = 'STARTER TRACK';
    this.pieces = STARTER.map((p) => ({ ...p }));
    this.bpmOverride = null;
    this.songName = null;
    this.songId = null;               // entry in public/songs/index.json, if any
    this.cues = [];                   // song cues (drink / moderation ...) set by main.js
    this.events = null;               // the song's instrument events (rhythm layer), set by the song library
    this.theme = { ...DEFAULT_THEME, custom: {} };      // the world's look (gfx/themes.js)
    this.weapon = { ...DEFAULT_WEAPON };                // what pints unlock (sim/weapons.js)
    this.undoStack = [];
    this.redoStack = [];
    this.listeners = new Set();
    this.load();
  }

  onChange(fn) { this.listeners.add(fn); }
  emit() { this.listeners.forEach((fn) => fn(this)); this.persist(); }

  snapshot() { return JSON.stringify({ pieces: this.pieces, theme: this.theme, weapon: this.weapon }); }
  checkpoint() {
    this.undoStack.push(this.snapshot());
    if (this.undoStack.length > UNDO_LIMIT) this.undoStack.shift();
    this.redoStack.length = 0;
  }
  undo() {
    if (!this.undoStack.length) return false;
    this.redoStack.push(this.snapshot());
    this.restore(this.undoStack.pop());
    this.emit();
    return true;
  }
  redo() {
    if (!this.redoStack.length) return false;
    this.undoStack.push(this.snapshot());
    this.restore(this.redoStack.pop());
    this.emit();
    return true;
  }

  restore(snapshot) {
    const o = JSON.parse(snapshot);
    this.pieces = o.pieces;
    if (o.theme) this.theme = o.theme;
    if (o.weapon) this.weapon = o.weapon;
  }

  insert(idx, piece) { this.checkpoint(); this.pieces.splice(idx, 0, piece); this.emit(); }
  remove(idx) { this.checkpoint(); this.pieces.splice(idx, 1); this.emit(); }
  move(idx, dir) {
    const j = idx + dir;
    if (j < 0 || j >= this.pieces.length) return false;
    this.checkpoint();
    [this.pieces[idx], this.pieces[j]] = [this.pieces[j], this.pieces[idx]];
    this.emit();
    return true;
  }
  setZone(idx, zone) { this.checkpoint(); this.pieces[idx].zone = zone; this.emit(); }
  setItems(idx, items) { this.checkpoint(); this.pieces[idx].items = items; this.emit(); }
  setTheme(theme) { this.checkpoint(); this.theme = theme; this.emit(); }
  setWeapon(weapon) { this.checkpoint(); this.weapon = weapon; this.emit(); }
  replaceAll(pieces) { this.checkpoint(); this.pieces = pieces; this.emit(); }

  track() { return new Track(this.pieces, { cues: this.cues }); }

  toJSON() {
    return { app: 'acid_racer', v: 1, name: this.name, bpmOverride: this.bpmOverride, songName: this.songName, songId: this.songId, theme: this.theme, weapon: this.weapon, pieces: this.pieces };
  }
  fromJSON(o) {
    if (!o || !Array.isArray(o.pieces) || !o.pieces.every((p) => PIECES[p?.type])) throw new Error('Not an Acid Racer track file');      // before touching the track you have
    this.name = o.name || 'IMPORTED';
    this.bpmOverride = o.bpmOverride || null;
    this.songName = o.songName || null;
    this.songId = o.songId || null;
    this.theme = { preset: o.theme?.preset || DEFAULT_THEME.preset, custom: o.theme?.custom || {} };
    this.weapon = { ...DEFAULT_WEAPON, ...(o.weapon || {}) };
    this.pieces = o.pieces.map((p) => ({ type: p.type, zone: ZONES[p.zone] ? p.zone : 'none', items: ITEMS[p.items] ? p.items : 'none' }));
    this.undoStack.length = 0; this.redoStack.length = 0;
    this.emit();
  }

  persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.toJSON())); } catch (e) { /* storage unavailable */ }
  }
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const o = JSON.parse(raw);
      if (o && Array.isArray(o.pieces) && o.pieces.length) {
        this.name = o.name || this.name;
        this.bpmOverride = o.bpmOverride || null;
        this.songName = o.songName || null;
        this.songId = o.songId || null;
        if (o.theme) this.theme = { preset: o.theme.preset || DEFAULT_THEME.preset, custom: o.theme.custom || {} };
        if (o.weapon) this.weapon = { ...DEFAULT_WEAPON, ...o.weapon };
        this.pieces = o.pieces;
      }
    } catch (e) { /* ignore corrupt storage */ }
  }
}
