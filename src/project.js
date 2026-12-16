import { Track } from './sim/track.js';

const KEY = 'acid_racer.project.v1';

// Starter layout, laid out against the built-in 128 BPM demo song:
// intro -> riser build -> drop -> tunnel/echo breakdown -> drop 2 -> outro.
const L = (type, zone = 'none') => ({ type, zone });
export const STARTER = [
  // intro
  L('straight'), L('straight'), L('left45'), L('right45'), L('straight'), L('hillup'), L('straight'), L('hilldown'),
  // build (riser)
  L('right45', 'hype'), L('left45', 'hype'), L('straight', 'hype'), L('booster', 'hype'), L('straight', 'hype'), L('straight', 'hype'), L('short', 'hype'), L('short', 'hype'), L('straight', 'hype'),
  // drop A
  L('jump'), L('booster'), L('left90'), L('right90'), L('straight'), L('wallride'), L('wallride'), L('hillup'), L('hilldown'), L('jump'), L('straight'), L('right45'), L('left45'), L('booster'), L('straight'),
  // breakdown
  L('straight', 'tunnel'), L('left45', 'tunnel'), L('straight', 'tunnel'), L('right45', 'echo'), L('straight', 'echo'), L('straight', 'echo'), L('straight', 'hype'), L('straight', 'hype'),
  // drop B
  L('jump'), L('booster'), L('wallride'), L('wallride'), L('left90'), L('right90'), L('gauntlet'), L('jump'), L('straight'), L('hillup'), L('hilldown'), L('booster'),
  // outro
  L('straight'), L('straight'), L('straight'), L('straight', 'echo'), L('straight', 'echo'), L('straight', 'echo'),
];

export class Project {
  constructor() {
    this.name = 'STARTER TRACK';
    this.pieces = STARTER.map((p) => ({ ...p }));
    this.bpmOverride = null;
    this.songName = null;
    this.songId = null;               // entry in public/songs/index.json, if any
    this.cues = [];                   // song cues (drink / moderation ...) set by main.js
    this.undoStack = [];
    this.redoStack = [];
    this.listeners = new Set();
    this.load();
  }

  onChange(fn) { this.listeners.add(fn); }
  emit() { this.listeners.forEach((fn) => fn(this)); this.persist(); }

  snapshot() { return JSON.stringify({ pieces: this.pieces }); }
  checkpoint() {
    this.undoStack.push(this.snapshot());
    if (this.undoStack.length > 100) this.undoStack.shift();
    this.redoStack.length = 0;
  }
  undo() {
    if (!this.undoStack.length) return false;
    this.redoStack.push(this.snapshot());
    this.pieces = JSON.parse(this.undoStack.pop()).pieces;
    this.emit();
    return true;
  }
  redo() {
    if (!this.redoStack.length) return false;
    this.undoStack.push(this.snapshot());
    this.pieces = JSON.parse(this.redoStack.pop()).pieces;
    this.emit();
    return true;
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
  replaceAll(pieces) { this.checkpoint(); this.pieces = pieces; this.emit(); }

  track() { return new Track(this.pieces, { cues: this.cues }); }

  toJSON() {
    return { app: 'acid_racer', v: 1, name: this.name, bpmOverride: this.bpmOverride, songName: this.songName, songId: this.songId, pieces: this.pieces };
  }
  fromJSON(o) {
    if (!o || !Array.isArray(o.pieces)) throw new Error('Not an Acid Racer track file');
    this.name = o.name || 'IMPORTED';
    this.bpmOverride = o.bpmOverride || null;
    this.songName = o.songName || null;
    this.songId = o.songId || null;
    this.pieces = o.pieces.map((p) => ({ type: p.type, zone: p.zone || 'none', items: p.items || 'none' }));
    this.undoStack.length = 0; this.redoStack.length = 0;
    this.emit();
  }

  persist() {
    try { localStorage.setItem(KEY, JSON.stringify(this.toJSON())); } catch (e) { /* storage unavailable */ }
  }
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const o = JSON.parse(raw);
      if (o && Array.isArray(o.pieces) && o.pieces.length) {
        this.name = o.name || this.name;
        this.bpmOverride = o.bpmOverride || null;
        this.songName = o.songName || null;
        this.songId = o.songId || null;
        this.pieces = o.pieces;
      }
    } catch (e) { /* ignore corrupt storage */ }
  }
}
