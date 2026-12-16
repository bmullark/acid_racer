import * as THREE from 'three';
import { PIECES, PIECE_IDS, ZONES, ZONE_IDS, RUNOFF_LEN } from '../sim/pieces.js';
import { Track } from '../sim/track.js';
import { unitsToSeconds, fmtTime, clamp, $ } from '../util.js';

/**
 * Builder mode: palette, inspector, orbit camera, song timeline.
 * Pieces are appended after the current selection, like laying track in a
 * THPS park editor: pick a piece, click again to keep extending.
 */
export class Editor {
  constructor({ world, project, audio }) {
    this.world = world;
    this.project = project;
    this.audio = audio;
    this.sel = project.pieces.length - 1;
    this.az = 0.5; this.el = 0.75; this.dist = 170;
    this.target = new THREE.Vector3();
    this.goal = new THREE.Vector3();
    this.active = false;
    this.previewing = false;
    this.hover = -1;
    this.tl = $('tl');
    this.tlctx = this.tl.getContext('2d');

    this.buildPalette();
    this.bindPointer();
    this.bindTimeline();
    project.onChange(() => this.refresh());
    audio.onSong(() => { this.refresh(); this.drawTimeline(); });
    this.refresh(true);
  }

  // ------------------------------------------------------------------ setup
  buildPalette() {
    const pal = $('palette-list');
    pal.innerHTML = '';
    PIECE_IDS.forEach((id, n) => {
      const d = PIECES[id];
      const b = document.createElement('button');
      b.className = 'piece-btn';
      b.style.setProperty('--c', d.color);
      b.title = `${d.name} - ${d.len / 10} beats`;
      b.innerHTML = `<span class="glyph">${d.glyph}</span><span class="nm">${d.name}</span><span class="key">${n < 9 ? n + 1 : n === 9 ? 0 : ''}</span>`;
      b.addEventListener('click', () => this.addPiece(id));
      pal.appendChild(b);
    });
  }

  bindPointer() {
    const cv = this.world.canvas;
    let drag = null;
    cv.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      cv.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, moved: 0, pan: e.button === 2 || e.shiftKey };
    });
    cv.addEventListener('pointermove', (e) => {
      if (!this.active) return;
      if (!drag) { this.hoverAt(e); return; }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.pan) {
        const cam = this.world.camera;
        const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
        const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
        const k = this.dist * 0.0016;
        this.target.addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
        this.goal.copy(this.target);
      } else {
        this.az -= dx * 0.008;
        this.el = clamp(this.el + dy * 0.008, 0.08, 1.5);
      }
    });
    cv.addEventListener('pointerup', (e) => {
      if (!this.active || !drag) return;
      if (drag.moved < 5 && !drag.pan) {
        const r = cv.getBoundingClientRect();
        const pi = this.world.pick(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        if (pi >= 0 && pi < this.project.pieces.length) this.select(pi);
      }
      drag = null;
    });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('wheel', (e) => {
      if (!this.active) return;
      e.preventDefault();
      this.dist = clamp(this.dist * Math.exp(e.deltaY * 0.0012), 25, 1200);
    }, { passive: false });

    window.addEventListener('keydown', (e) => {
      if (!this.active || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      const n = this.project.pieces.length;
      if (e.key === 'ArrowLeft') this.select(Math.max(0, this.sel - 1));
      else if (e.key === 'ArrowRight') this.select(Math.min(n - 1, this.sel + 1));
      else if (e.key === 'Delete' || e.key === 'Backspace') this.deleteSel();
      else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? this.project.redo() : this.project.undo(); }
      else if (e.key === '[') this.moveSel(-1);
      else if (e.key === ']') this.moveSel(1);
      else if (/^[0-9]$/.test(e.key)) {
        const k = e.key === '0' ? 9 : Number(e.key) - 1;
        if (PIECE_IDS[k]) this.addPiece(PIECE_IDS[k]);
      } else if (e.key.toLowerCase() === 'f') this.fitAll();
      else if (e.key === ' ') { e.preventDefault(); this.togglePreview(); }
    });
  }

  hoverAt(e) {
    const r = this.world.canvas.getBoundingClientRect();
    const pi = this.world.pick(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.world.canvas.style.cursor = pi >= 0 && pi < this.project.pieces.length ? 'pointer' : 'grab';
  }

  bindTimeline() {
    const tl = this.tl;
    tl.addEventListener('pointerdown', (e) => {
      const r = tl.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      const hit = this.pieceAtX(x);
      if (hit >= 0 && y > r.height - 44) this.select(hit);
      else if (this.audio.song) {
        // scrub preview position
        const t = (x / r.width) * this.audio.song.duration;
        this.togglePreview(true, t);
      }
    });
    tl.addEventListener('pointermove', (e) => {
      const r = tl.getBoundingClientRect();
      const h = (e.clientY - r.top) > r.height - 44 ? this.pieceAtX(e.clientX - r.left) : -1;
      if (h !== this.hover) { this.hover = h; this.drawTimeline(); }
    });
    window.addEventListener('resize', () => this.drawTimeline());
  }

  // ------------------------------------------------------------------ actions
  get bpm() { return this.audio.bpm; }

  select(i) {
    this.sel = clamp(i, -1, this.project.pieces.length - 1);
    this.refresh(false);
  }

  addPiece(type) {
    const at = this.sel + 1;
    const prev = this.project.pieces[this.sel];
    this.project.insert(at, { type, zone: prev && prev.zone === 'none' ? 'none' : (prev ? prev.zone : 'none') });
    this.sel = at;
    this.refresh(false);
  }

  deleteSel() {
    if (this.sel < 0 || !this.project.pieces.length) return;
    this.project.remove(this.sel);
    this.sel = Math.min(this.sel, this.project.pieces.length - 1);
    this.refresh(false);
  }

  moveSel(dir) {
    if (this.sel < 0) return;
    if (this.project.move(this.sel, dir)) { this.sel += dir; this.refresh(false); }
  }

  dupSel() {
    if (this.sel < 0) return;
    const p = this.project.pieces[this.sel];
    this.project.insert(this.sel + 1, { ...p });
    this.sel++;
    this.refresh(false);
  }

  fillToSong() {
    const song = this.audio.song; if (!song) return;
    const bpm = this.bpm;
    const tr = this.project.track();
    const have = song.offset + unitsToSeconds(tr.length, bpm);
    let need = song.duration - have - unitsToSeconds(RUNOFF_LEN, bpm) * 0.5;
    if (need <= 0) return;
    const add = [];
    const per = unitsToSeconds(40, bpm);
    while (need > per * 0.5) { add.push({ type: 'straight', zone: 'none' }); need -= per; }
    this.project.replaceAll([...this.project.pieces, ...add]);
    this.sel = this.project.pieces.length - 1;
    this.refresh(false);
  }

  trimToSong() {
    const song = this.audio.song; if (!song) return;
    const bpm = this.bpm;
    const pcs = this.project.pieces.slice();
    const end = () => song.offset + unitsToSeconds(new Track(pcs).length, bpm);
    while (pcs.length > 1 && end() > song.duration) pcs.pop();
    this.project.replaceAll(pcs);
    this.sel = Math.min(this.sel, pcs.length - 1);
    this.refresh(false);
  }

  togglePreview(forceOn, at) {
    if (!this.audio.song) return;
    if (this.previewing && !forceOn) { this.audio.stop(); this.previewing = false; }
    else { this.audio.play(at ?? (this.audio.songTime() || 0), { loop: false }); this.previewing = true; }
    $('btn-preview').textContent = this.previewing ? '■ STOP' : '▶ PREVIEW';
  }

  setActive(on) {
    this.active = on;
    this.world.setFog(!on);
    if (!on && this.previewing) this.togglePreview();
    if (on) this.refresh(true);
  }

  // ------------------------------------------------------------------ view sync
  refresh(recenter = false) {
    const prj = this.project;
    if (this.sel >= prj.pieces.length) this.sel = prj.pieces.length - 1;
    this.track = prj.track();
    this.world.setTrack(this.track);
    this.world.setSelected(this.sel);
    this.world.setCursor(this.track, this.sel);
    this.focusSel(recenter);
    this.renderInspector();
    this.drawTimeline();
    $('proj-name').value = prj.name;
  }

  focusSel(recenter) {
    const tr = this.track;
    let s;
    if (this.sel >= 0 && this.sel < tr.pieces.length) { const [a, b] = tr.pieceRange(this.sel); s = (a + b) / 2; }
    else s = tr.length / 2;
    const S = tr.sample(s);
    this.goal.set(S.x, S.y, S.z);
    if (recenter) this.fitAll();
    else if (this.dist > 320) { this.dist = 200; this.el = Math.min(this.el, 0.8); }   // zoom in from the overview when editing
  }

  /** Frame the whole track. */
  fitAll() {
    const tr = this.track;
    let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < tr.n; i += 3) {
      const p = [tr.px[i], tr.py[i], tr.pz[i]];
      for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
    }
    const c = new THREE.Vector3((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
    const r = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2;
    this.target.copy(c); this.goal.copy(c);
    this.dist = clamp(r * 2.0 + 40, 80, 1200);
    this.el = 0.95;
  }

  renderInspector() {
    const prj = this.project, tr = this.track, bpm = this.bpm;
    const song = this.audio.song;
    const el = $('inspector-body');
    const p = prj.pieces[this.sel];
    let html = '';
    if (p) {
      const d = PIECES[p.type];
      const [a, b] = tr.pieceRange(this.sel);
      const off = song ? song.offset : 0;
      html += `<div class="sel-title" style="--c:${d.color}"><span class="glyph">${d.glyph}</span> ${d.name.toUpperCase()}<small>#${this.sel + 1}</small></div>`;
      html += `<div class="kv"><span>STARTS</span><b>${fmtTime(off + unitsToSeconds(a, bpm))}</b></div>`;
      html += `<div class="kv"><span>LENGTH</span><b>${d.len / 10} beats / ${unitsToSeconds(d.len, bpm).toFixed(1)}s</b></div>`;
      html += `<div class="sub">MUSIC ZONE</div><div class="zones">`;
      for (const z of ZONE_IDS) {
        html += `<button class="zone-btn ${p.zone === z ? 'on' : ''}" data-zone="${z}" style="--c:${zoneCss(z)}">${ZONES[z].short}</button>`;
      }
      html += `</div><div class="note">${ZONES[p.zone].note}</div>`;
      html += `<div class="sub">ITEMS</div><div class="zones">`;
      for (const [k, label] of [['none', 'NONE'], ['orbs', 'ORB TRAIL']]) {
        html += `<button class="zone-btn ${(p.items || 'none') === k ? 'on' : ''}" data-items="${k}" style="--c:#00f0ff">${label}</button>`;
      }
      html += `</div><div class="note">Orbs give a small speed boost. Wall rides and banked corners get wall boost pads automatically.</div>`;
      html += `<div class="row"><button data-act="left">◀ [</button><button data-act="right">] ▶</button><button data-act="dup">DUP</button><button data-act="del" class="danger">DEL</button></div>`;
    } else {
      html += `<div class="note">No piece selected. Click a piece in the palette to start laying track.</div>`;
    }
    const total = song ? song.offset + unitsToSeconds(tr.length, bpm) : unitsToSeconds(tr.length, bpm);
    const diff = song ? total - song.duration : 0;
    html += `<div class="sub">TRACK vs SONG</div>`;
    html += `<div class="kv"><span>PIECES</span><b>${prj.pieces.length}</b></div>`;
    html += `<div class="kv"><span>TRACK</span><b>${fmtTime(total)}</b></div>`;
    if (song) {
      html += `<div class="kv"><span>SONG</span><b>${fmtTime(song.duration)}</b></div>`;
      html += `<div class="kv ${Math.abs(diff) < 4 ? 'good' : 'warn'}"><span>${diff > 0 ? 'OVER' : 'UNDER'}</span><b>${Math.abs(diff).toFixed(1)}s</b></div>`;
      html += `<div class="row"><button data-act="fill">FILL TO SONG</button><button data-act="trim">TRIM TO SONG</button></div>`;
    }
    el.innerHTML = html;
    el.querySelectorAll('[data-zone]').forEach((b) => b.addEventListener('click', () => this.project.setZone(this.sel, b.dataset.zone)));
    el.querySelectorAll('[data-items]').forEach((b) => b.addEventListener('click', () => this.project.setItems(this.sel, b.dataset.items)));
    el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
      const a = b.dataset.act;
      if (a === 'left') this.moveSel(-1); else if (a === 'right') this.moveSel(1);
      else if (a === 'dup') this.dupSel(); else if (a === 'del') this.deleteSel();
      else if (a === 'fill') this.fillToSong(); else if (a === 'trim') this.trimToSong();
    }));

    $('song-name').textContent = song ? `${song.name}` : 'NO SONG';
    $('bpm').value = Math.round(bpm * 10) / 10;
    $('song-info').textContent = song ? `${fmtTime(song.duration)}  DETECTED ${song.detectedBpm}` : '';
  }

  // ------------------------------------------------------------------ timeline
  timeToX(t, w) { const d = this.audio.song ? this.audio.song.duration : 120; return (t / d) * w; }

  pieceSpans() {
    const tr = this.track, bpm = this.bpm;
    const off = this.audio.song ? this.audio.song.offset : 0;
    return tr.pieces.map((p, i) => {
      const [a, b] = tr.pieceRange(i);
      return { i, p, t0: off + unitsToSeconds(a, bpm), t1: off + unitsToSeconds(b, bpm) };
    });
  }

  pieceAtX(x) {
    if (!this.track) return -1;
    const w = this.tl.clientWidth;
    for (const sp of this.pieceSpans()) {
      if (x >= this.timeToX(sp.t0, w) && x < this.timeToX(sp.t1, w)) return sp.i;
    }
    return -1;
  }

  drawTimeline() {
    const cv = this.tl;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const g = this.tlctx;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#0a0418'; g.fillRect(0, 0, w, h);
    const song = this.audio.song;
    const waveH = h - 50;
    if (song) {
      const dur = song.duration;
      // beat grid
      const beat = 60 / this.bpm;
      let n = 0;
      for (let t = song.offset; t < dur; t += beat, n++) {
        const x = Math.round((t / dur) * w);
        const bar = n % 4 === 0;
        g.fillStyle = bar ? (n % 16 === 0 ? 'rgba(182,255,0,0.45)' : 'rgba(182,255,0,0.18)') : 'rgba(182,255,0,0.06)';
        g.fillRect(x, 0, 1, waveH);
        if (n % 16 === 0) { g.fillStyle = '#7f9a2a'; g.font = '9px monospace'; g.fillText(String(n / 4 + 1), x + 3, 10); }
      }
      // waveform
      const pk = song.peaks;
      g.fillStyle = '#5b2ad0';
      for (let x = 0; x < w; x++) {
        const v = pk[Math.min(pk.length - 1, Math.floor((x / w) * pk.length))];
        const hh = v * waveH * 0.48;
        g.fillRect(x, waveH / 2 - hh, 1, hh * 2 || 1);
      }
      // drops
      for (const t of song.drops) {
        const x = (t / dur) * w;
        g.fillStyle = '#ff2bd6'; g.fillRect(x, 0, 2, waveH);
        g.font = '9px monospace'; g.fillText('DROP', x + 4, 22);
      }
      // song cues: pints (drink) and the "in moderation" cut-off
      for (const c of song.cues || []) {
        const x = ((song.offset + (c.beat * 60) / this.bpm) / dur) * w;
        if (c.kind === 'drink') { g.fillStyle = '#ffd23a'; g.fillRect(x - 1, waveH - 16, 3, 16); g.fillStyle = '#f6ecd2'; g.fillRect(x - 2, waveH - 20, 5, 4); }
        else if (c.kind === 'moderation') { g.fillStyle = '#00f0ff'; g.fillRect(x, waveH - 10, 2, 10); }
      }
      // playhead
      if (this.previewing) {
        const x = (this.audio.songTime() / dur) * w;
        g.fillStyle = '#fff'; g.fillRect(x, 0, 2, h);
      }
    } else {
      g.fillStyle = '#6a5a90'; g.font = '11px monospace';
      g.fillText('LOAD A SONG (or use the demo) TO SEE THE WAVEFORM', 12, waveH / 2);
    }

    // pieces
    const y0 = h - 44, bh = 28;
    for (const sp of this.pieceSpans()) {
      const x0 = this.timeToX(sp.t0, w), x1 = this.timeToX(sp.t1, w);
      const d = PIECES[sp.p.type];
      g.fillStyle = d.color;
      g.globalAlpha = sp.i === this.sel ? 1 : 0.65;
      g.fillRect(x0, y0 + 8, Math.max(1, x1 - x0 - 1), bh - 8);
      g.globalAlpha = 1;
      if (sp.p.zone !== 'none') {
        const zc = ZONES[sp.p.zone].color;
        g.fillStyle = `rgb(${zc[0] * 255 | 0},${zc[1] * 255 | 0},${zc[2] * 255 | 0})`;
        g.fillRect(x0, y0, Math.max(1, x1 - x0 - 1), 6);
      }
      if (x1 - x0 > 18) { g.fillStyle = '#000'; g.font = '12px monospace'; g.fillText(d.glyph, x0 + 3, y0 + 23); }
      if (sp.i === this.sel || sp.i === this.hover) {
        g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(x0 + 1, y0 + 1, Math.max(1, x1 - x0 - 3), bh + 4);
      }
    }
    if (this.track && song) {
      const endT = song.offset + unitsToSeconds(this.track.length, this.bpm);
      if (endT > song.duration) {
        g.fillStyle = '#ff3b3b'; g.fillRect(w - 3, 0, 3, h);
        g.font = '10px monospace'; g.fillText('SONG ENDS', w - 70, waveH - 4);
      }
    }
  }

  // ------------------------------------------------------------------ per-frame
  update(dt, t) {
    if (this.previewing && !this.audio.playing) { this.previewing = false; $('btn-preview').textContent = '▶ PREVIEW'; }
    if (this.previewing) this.drawTimeline();
    this.target.lerp(this.goal, 1 - Math.exp(-dt * 6));
    const c = this.world.camera;
    const r = this.dist;
    c.position.set(
      this.target.x + r * Math.cos(this.el) * Math.sin(this.az),
      this.target.y + r * Math.sin(this.el),
      this.target.z + r * Math.cos(this.el) * Math.cos(this.az));
    c.lookAt(this.target);
    c.fov = 55; c.updateProjectionMatrix();
    this.world.update(dt, this.previewing ? this.audio.beatPhase() : (t * 2 % 1) * 0.0 + 0.5, c.position);
    this.world.render();
  }
}

export function zoneCss(z) {
  const c = ZONES[z].color;
  return z === 'none' ? '#6a5a90' : `rgb(${c[0] * 255 | 0},${c[1] * 255 | 0},${c[2] * 255 | 0})`;
}
