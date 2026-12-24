import { PIECES } from '../sim/pieces.js';
import { ZONES } from '../sim/zones.js';
import { unitsToSeconds } from '../sim/tempo.js';
import { finishTime } from './layoutTools.js';
import { TimelineWindow } from './timelineWindow.js';
import { bindPointerGestures } from './pointerGestures.js';
import { isCompact } from './compact.js';

/** Colours for the canvas (the DOM side uses CSS tokens in styles/tokens.css). */
const COLOR = {
  background: '#0a0418', beatBar16: 'rgba(182,255,0,0.45)', beatBar4: 'rgba(182,255,0,0.18)', beat: 'rgba(182,255,0,0.06)',
  barLabel: '#7f9a2a', waveform: '#5b2ad0', drop: '#ff2bd6', drink: '#ffd23a', drinkHead: '#f6ecd2', moderation: '#00f0ff',
  playhead: '#fff', empty: '#6a5a90', over: '#ff3b3b', glyph: '#000', outline: '#fff', finish: '#ffffff',
};
const PIECE_BAND_HEIGHT = 44;         // bottom strip that holds the pieces
const NO_SONG_SECONDS = 120;
const COMPACT_PX_PER_SECOND = 28;     // opening zoom on a phone: a straight is about a fingertip wide

/**
 * The song timeline: waveform, beat grid, drops and cues on top; the track's
 * pieces laid out underneath in song time. Click a piece to select it, click
 * the waveform to preview from there. Zoomed in (as it opens on a phone), drag to
 * scroll and pinch to zoom.
 *
 * `view()` returns the editor's current state: { track, bpm, selected, previewing }.
 */
export class Timeline {
  constructor(canvas, { audio, view, onSelect, onScrub }) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.audio = audio;
    this.view = view;
    this.hover = -1;
    this.window = new TimelineWindow();
    this.following = false;           // keep the playhead in view, until you scroll away from it
    this.bind(onSelect, onScrub);
  }

  bind(onSelect, onScrub) {
    const cv = this.canvas;
    const at = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, inPieces: e.clientY - r.top > r.height - PIECE_BAND_HEIGHT, width: r.width }; };
    const setHover = (hover) => { if (hover !== this.hover) { this.hover = hover; this.draw(); } };
    bindPointerGestures(cv, {
      onTap: (e) => {
        const { x, inPieces, width } = at(e);
        const hit = inPieces ? this.pieceAtX(x) : -1;
        if (hit >= 0) onSelect(hit);
        else if (this.audio.song) onScrub(this.window.toTime(x, width));
      },
      onDrag: (dx) => this.scroll(dx),
      onPinch: ({ scale, dx, x }) => { this.window.zoomAt(x - cv.getBoundingClientRect().left, cv.clientWidth, scale); this.scroll(dx); },
      onHover: (e) => { const { x, inPieces } = at(e); setHover(inPieces ? this.pieceAtX(x) : -1); },
    });
    window.addEventListener('resize', () => this.draw());
  }

  // ------------------------------------------------------------------ geometry
  timeToX(t, width) { return this.window.toX(t, width); }

  scroll(dx) {
    this.following = false;
    this.window.show(this.window.start - (dx / this.canvas.clientWidth) * this.window.span);
    this.draw();
  }

  /** Bring piece i into view. */
  reveal(i) {
    if (!this.canvas.clientWidth) return;           // the builder is not on screen
    this.fitWindow();
    const span = this.spans()[i];
    if (span) this.window.reveal(span.t0, span.t1);
  }

  /** A new song opens on all of it, or on a phone on its first few seconds, close enough to tap a piece. */
  fitWindow() {
    const duration = this.audio.song ? this.audio.song.duration : NO_SONG_SECONDS;
    this.window.fit(duration, isCompact() ? this.canvas.clientWidth / COMPACT_PX_PER_SECOND : duration);
  }

  /** Each piece with the song time it starts and ends at. */
  spans() {
    const { track, bpm } = this.view();
    if (!track) return [];
    const offset = this.audio.song ? this.audio.song.offset : 0;
    return track.pieces.map((piece, i) => {
      const [a, b] = track.pieceRange(i);
      return { i, piece, t0: offset + unitsToSeconds(a, bpm), t1: offset + unitsToSeconds(b, bpm) };
    });
  }

  pieceAtX(x) {
    if (!this.view().track) return -1;
    const w = this.canvas.clientWidth;
    const hit = this.spans().find((sp) => x >= this.timeToX(sp.t0, w) && x < this.timeToX(sp.t1, w));
    return hit ? hit.i : -1;
  }

  // ------------------------------------------------------------------ drawing
  draw() {
    const cv = this.canvas;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * ratio) || cv.height !== Math.round(h * ratio)) { cv.width = Math.round(w * ratio); cv.height = Math.round(h * ratio); }
    this.fitWindow();
    if (this.following && this.view().previewing) this.window.reveal(this.audio.songTime());
    this.g.setTransform(ratio, 0, 0, ratio, 0, 0);
    const g = this.g, song = this.audio.song, waveHeight = h - 50;
    g.clearRect(0, 0, w, h);
    g.fillStyle = COLOR.background; g.fillRect(0, 0, w, h);

    if (song) {
      this.drawBeatGrid(g, song, w, waveHeight);
      this.drawWaveform(g, song, w, waveHeight);
      this.drawMarkers(g, song, w, waveHeight);
      if (this.view().previewing) { g.fillStyle = COLOR.playhead; g.fillRect(this.timeToX(this.audio.songTime(), w), 0, 2, h); }
    } else {
      g.fillStyle = COLOR.empty; g.font = '11px monospace';
      g.fillText('LOAD A SONG (or use the demo) TO SEE THE WAVEFORM', 12, waveHeight / 2);
    }
    this.drawPieces(g, w, h);
    this.drawOverrun(g, song, w, h, waveHeight);
    this.drawWindowBar(g, w);
  }

  drawBeatGrid(g, song, w, waveHeight) {
    const beat = 60 / this.view().bpm;
    let n = 0;
    for (let t = song.offset; t < song.duration; t += beat, n++) {
      const x = Math.round(this.timeToX(t, w));
      g.fillStyle = n % 16 === 0 ? COLOR.beatBar16 : n % 4 === 0 ? COLOR.beatBar4 : COLOR.beat;
      g.fillRect(x, 0, 1, waveHeight);
      if (n % 16 === 0) { g.fillStyle = COLOR.barLabel; g.font = '9px monospace'; g.fillText(String(n / 4 + 1), x + 3, 10); }
    }
  }

  drawWaveform(g, song, w, waveHeight) {
    const peaks = song.peaks;
    g.fillStyle = COLOR.waveform;
    for (let x = 0; x < w; x++) {
      const v = peaks[Math.min(peaks.length - 1, Math.floor((this.window.toTime(x, w) / song.duration) * peaks.length))];
      const half = v * waveHeight * 0.48;
      g.fillRect(x, waveHeight / 2 - half, 1, half * 2 || 1);
    }
  }

  /** Detected drops, the finish (where a library song's outro starts), plus the song's pint (drink) and "in moderation" cues. */
  drawMarkers(g, song, w, waveHeight) {
    if (song.finishBeat) {
      const x = this.timeToX(finishTime(song, this.view().bpm), w);
      g.fillStyle = COLOR.finish; g.fillRect(x, 0, 2, waveHeight);
      g.font = '9px monospace'; g.fillText('FINISH · OUTRO', x - 82, 12);
    }
    for (const t of song.drops) {
      const x = this.timeToX(t, w);
      g.fillStyle = COLOR.drop; g.fillRect(x, 0, 2, waveHeight);
      g.font = '9px monospace'; g.fillText('DROP', x + 4, 22);
    }
    const bpm = this.view().bpm;
    for (const c of song.cues || []) {
      const x = this.timeToX(song.offset + (c.beat * 60) / bpm, w);
      if (c.kind === 'drink') {
        g.fillStyle = COLOR.drink; g.fillRect(x - 1, waveHeight - 16, 3, 16);
        g.fillStyle = COLOR.drinkHead; g.fillRect(x - 2, waveHeight - 20, 5, 4);
      } else if (c.kind === 'moderation') {
        g.fillStyle = COLOR.moderation; g.fillRect(x, waveHeight - 10, 2, 10);
      }
    }
  }

  drawPieces(g, w, h) {
    const { selected } = this.view();
    const top = h - PIECE_BAND_HEIGHT, bar = 28;
    for (const sp of this.spans()) {
      const x0 = this.timeToX(sp.t0, w), x1 = this.timeToX(sp.t1, w), width = Math.max(1, x1 - x0 - 1);
      const def = PIECES[sp.piece.type];
      g.fillStyle = def.color;
      g.globalAlpha = sp.i === selected ? 1 : 0.65;
      g.fillRect(x0, top + 8, width, bar - 8);
      g.globalAlpha = 1;
      if (sp.piece.zone !== 'none') {
        const [r, gr, b] = ZONES[sp.piece.zone].color;
        g.fillStyle = `rgb(${(r * 255) | 0},${(gr * 255) | 0},${(b * 255) | 0})`;
        g.fillRect(x0, top, width, 6);
      }
      if (x1 - x0 > 18) { g.fillStyle = COLOR.glyph; g.font = '12px monospace'; g.fillText(def.glyph, x0 + 3, top + 23); }
      if (sp.i === selected || sp.i === this.hover) {
        g.strokeStyle = COLOR.outline; g.lineWidth = 2; g.strokeRect(x0 + 1, top + 1, Math.max(1, x1 - x0 - 3), bar + 4);
      }
    }
  }

  /** Red bar at the right edge when the track outlasts the song. */
  drawOverrun(g, song, w, h, waveHeight) {
    const { track, bpm } = this.view();
    if (!track || !song) return;
    if (song.offset + unitsToSeconds(track.length, bpm) > song.duration) {
      const x = this.timeToX(song.duration, w);
      g.fillStyle = COLOR.over; g.fillRect(x - 3, 0, 3, h);
      g.font = '10px monospace'; g.fillText('SONG ENDS', x - 70, waveHeight - 4);
    }
  }

  /** Zoomed in: a thin bar along the bottom shows which part of the song this is. */
  drawWindowBar(g, w) {
    const { start, span, duration, whole } = this.window;
    if (whole) return;
    g.fillStyle = COLOR.waveform; g.fillRect((start / duration) * w, g.canvas.clientHeight - 4, (span / duration) * w, 3);
  }
}
