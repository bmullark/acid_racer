import { clamp } from '../util/math.js';
import { $ } from '../util/dom.js';
import { OrbitCamera } from './orbitCamera.js';
import { buildPiecePalette } from './piecePalette.js';
import { Inspector } from './inspector.js';
import { Timeline } from './timeline.js';
import { BuilderDock } from './builderDock.js';
import { isCompact } from './compact.js';
import { bindHotkeys } from './hotkeys.js';
import { piecesToFillSong, piecesTrimmedToSong } from './layoutTools.js';

const DESKTOP_FILL = 0.56;         // the panels cover the edges of the desktop view

/**
 * Builder mode. Pieces are appended after the current selection, like laying
 * track in a THPS park editor: pick a piece, click again to keep extending.
 *
 * This class holds the selection and the actions; the panels it composes
 * (palette, inspector, timeline, orbit camera, hotkeys, compact dock) live in their own files.
 * `app` is the shared context ({ world, audio, project }) - see app/context.js.
 */
export class Editor {
  constructor(app) {
    this.world = app.world;
    this.project = app.project;
    this.audio = app.audio;
    this.selected = this.project.pieces.length - 1;
    this.active = false;
    this.previewing = false;
    this.track = null;

    this.orbit = new OrbitCamera(this.world.camera);
    this.inspector = new Inspector(this);
    this.dock = new BuilderDock(this);
    this.timeline = new Timeline($('tl'), {
      audio: this.audio,
      view: () => ({ track: this.track, bpm: this.bpm, selected: this.selected, previewing: this.previewing }),
      onSelect: (i) => this.select(i),
      onScrub: (t) => this.togglePreview(true, t),
    });
    buildPiecePalette($('palette-list'), (id) => this.addPiece(id));
    this.orbit.bind(this.world.canvas, {
      isActive: () => this.active,
      onClick: (e) => this.pickAt(e),
      onHover: (e) => { this.world.canvas.style.cursor = this.pieceUnder(e) >= 0 ? 'pointer' : 'grab'; },
    });
    bindHotkeys(this);

    this.project.onChange(() => this.refresh());
    this.audio.onSong(() => this.refresh());
    this.refresh(true);
  }

  get bpm() { return this.audio.bpm; }

  // ------------------------------------------------------------------ picking
  /** Piece index under a pointer event, or -1. */
  pieceUnder(e) {
    const r = this.world.canvas.getBoundingClientRect();
    const index = this.world.pick(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    return index >= 0 && index < this.project.pieces.length ? index : -1;
  }

  pickAt(e) {
    const index = this.pieceUnder(e);
    if (index >= 0) this.select(index);
  }

  // ------------------------------------------------------------------ editing actions
  select(i) {
    this.selected = clamp(i, -1, this.project.pieces.length - 1);
    this.refresh(false);
  }

  addPiece(type) {
    const at = this.selected + 1;
    const previous = this.project.pieces[this.selected];
    this.project.insert(at, { type, zone: previous ? previous.zone : 'none' });       // new track continues the zone
    this.selected = at;
    this.refresh(false);
  }

  deleteSelected() {
    if (this.selected < 0 || !this.project.pieces.length) return;
    this.project.remove(this.selected);
    this.selected = Math.min(this.selected, this.project.pieces.length - 1);
    this.refresh(false);
  }

  moveSelected(dir) {
    if (this.selected < 0) return;
    if (this.project.move(this.selected, dir)) { this.selected += dir; this.refresh(false); }
  }

  duplicateSelected() {
    if (this.selected < 0) return;
    this.project.insert(this.selected + 1, { ...this.project.pieces[this.selected] });
    this.selected++;
    this.refresh(false);
  }

  fillToSong() {
    const song = this.audio.song;
    const pieces = song && piecesToFillSong(this.project.pieces, this.project.track(), song, this.bpm);
    if (!pieces) return;
    this.project.replaceAll(pieces);
    this.selected = pieces.length - 1;
    this.refresh(false);
  }

  trimToSong() {
    const song = this.audio.song;
    if (!song) return;
    const pieces = piecesTrimmedToSong(this.project.pieces, song, this.bpm);
    this.project.replaceAll(pieces);
    this.selected = Math.min(this.selected, pieces.length - 1);
    this.refresh(false);
  }

  // ------------------------------------------------------------------ preview and mode
  togglePreview(forceOn, at) {
    if (!this.audio.song) return;
    if (this.previewing && !forceOn) { this.audio.stop(); this.previewing = false; }
    else { this.audio.play(at ?? (this.audio.songTime() || 0), { loop: false }); this.previewing = this.timeline.following = true; }
    $('btn-preview').textContent = this.previewing ? '■ STOP' : '▶ PREVIEW';
  }

  setActive(on) {
    this.active = on;
    this.world.setFog(!on);
    if (!on && this.previewing) this.togglePreview();
    if (on) { this.refresh(true); this.dock.greet(); } else this.dock.leave();
  }

  fitAll() { this.orbit.frameTrack(this.track, isCompact() ? 0.92 : DESKTOP_FILL); }

  // ------------------------------------------------------------------ view sync
  /** Rebuild the track and re-render every panel. */
  refresh(recenter = false) {
    const project = this.project;
    if (this.selected >= project.pieces.length) this.selected = project.pieces.length - 1;
    this.track = project.track();
    this.world.setTheme(project.theme);
    this.world.setTrack(this.track);
    this.world.setSelected(this.selected);
    this.world.setCursor(this.track, this.selected);
    this.focusSelected(recenter);
    this.inspector.render();
    this.dock.render();
    this.timeline.reveal(this.selected);
    this.timeline.draw();
    $('proj-name').value = project.name;
  }

  focusSelected(recenter) {
    const tr = this.track;
    const s = this.selected >= 0 && this.selected < tr.pieces.length
      ? (tr.pieceRange(this.selected)[0] + tr.pieceRange(this.selected)[1]) / 2
      : tr.length / 2;
    const S = tr.sample(s);
    this.orbit.lookAt(S.x, S.y, S.z);
    if (recenter) this.fitAll(); else this.orbit.zoomInFromOverview();
  }

  // ------------------------------------------------------------------ per-frame
  update(dt) {
    if (this.previewing && !this.audio.playing) { this.previewing = false; $('btn-preview').textContent = '▶ PREVIEW'; }
    if (this.previewing) this.timeline.draw();
    this.orbit.update(dt);
    this.world.update(dt, this.previewing ? this.audio.beatPhase() : 0.5, this.world.camera.position);
    this.world.render();
  }
}
