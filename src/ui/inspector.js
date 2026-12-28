import { PIECES, ITEMS } from '../sim/pieces.js';
import { ZONES, ZONE_IDS } from '../sim/zones.js';
import { unitsToSeconds, unitsToBeats } from '../sim/tempo.js';
import { formatClock } from '../util/format.js';
import { $ } from '../util/dom.js';
import { zoneCss } from './zoneColors.js';

const kv = (label, value, cls = '') => `<div class="kv ${cls}"><span>${label}</span><b>${value}</b></div>`;

/**
 * The right-hand panel: details and zone / item controls for the selected
 * piece, plus the track-vs-song length summary. Re-rendered on every change.
 * `editor` is the builder state + actions (see ui/editor.js).
 */
export class Inspector {
  constructor(editor) { this.editor = editor; }

  render() {
    const { project, track, audio, selected } = this.editor;
    const song = audio.song, bpm = this.editor.bpm;
    const piece = project.pieces[selected];
    const body = $('inspector-body');
    body.innerHTML = (piece ? this.pieceSection(piece, track, song, bpm) : '<div class="note">No piece selected. Pick one from PIECES to start laying track.</div>')
      + this.summarySection(project, track, song, bpm);
    this.bind(body);
    this.renderTopBar(song, bpm);
  }

  pieceSection(piece, track, song, bpm) {
    const def = PIECES[piece.type];
    const [a] = track.pieceRange(this.editor.selected);
    const offset = song ? song.offset : 0;
    const zoneButtons = ZONE_IDS.map((z) =>
      `<button class="zone-btn ${piece.zone === z ? 'on' : ''}" data-zone="${z}" style="--c:${zoneCss(z)}">${ZONES[z].short}</button>`).join('');
    const itemButtons = Object.entries(ITEMS).map(([k, item]) =>
      `<button class="zone-btn ${(piece.items || 'none') === k ? 'on' : ''}" data-items="${k}" style="--c:var(--cyan)">${item.label}</button>`).join('');
    return `
      <div class="sel-title" style="--c:${def.color}"><span class="glyph">${def.glyph}</span> ${def.name.toUpperCase()}<small>#${this.editor.selected + 1}</small></div>
      ${kv('STARTS', formatClock(offset + unitsToSeconds(a, bpm)))}
      ${kv('LENGTH', `${+unitsToBeats(def.len).toFixed(2)} beats / ${unitsToSeconds(def.len, bpm).toFixed(1)}s`)}
      <div class="sub">MUSIC ZONE</div><div class="zones">${zoneButtons}</div>
      <div class="note">${ZONES[piece.zone].note}</div>
      <div class="sub">ITEMS</div><div class="zones">${itemButtons}</div>
      <div class="note items-note">Orbs give a small speed boost, pints charge the weapon. Wall rides and banked corners get wall boost pads, and some a line of orbs, automatically.</div>
      <div class="row piece-actions"><button data-act="left" title="Move it earlier">◀ <span class="key-hint">[</span><span class="touch-hint">MOVE</span></button><button data-act="right" title="Move it later"><span class="key-hint">]</span><span class="touch-hint">MOVE</span> ▶</button><button data-act="dup">DUP</button><button data-act="del" class="danger">DEL</button></div>`;
  }

  summarySection(project, track, song, bpm) {
    const total = (song ? song.offset : 0) + unitsToSeconds(track.length, bpm);
    let html = `<div class="sub">TRACK vs SONG</div>${kv('PIECES', project.pieces.length)}${kv('TRACK', formatClock(total))}`;
    if (song) {
      const diff = total - song.duration;
      html += kv('SONG', formatClock(song.duration))
        + kv(diff > 0 ? 'OVER' : 'UNDER', `${Math.abs(diff).toFixed(1)}s`, Math.abs(diff) < 4 ? 'good' : 'warn')
        + '<div class="row"><button data-act="fill">FILL TO SONG</button><button data-act="trim">TRIM TO SONG</button></div>';
    }
    return html;
  }

  bind(body) {
    const e = this.editor;
    body.querySelectorAll('[data-zone]').forEach((b) => b.addEventListener('click', () => e.project.setZone(e.selected, b.dataset.zone)));
    body.querySelectorAll('[data-items]').forEach((b) => b.addEventListener('click', () => e.project.setItems(e.selected, b.dataset.items)));
    const actions = { left: () => e.moveSelected(-1), right: () => e.moveSelected(1), dup: () => e.duplicateSelected(), del: () => e.deleteSelected(), fill: () => e.fillToSong(), trim: () => e.trimToSong() };
    body.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', actions[b.dataset.act]));
  }

  /** Song name / BPM / detected tempo shown in the top bar. */
  renderTopBar(song, bpm) {
    $('song-name').textContent = song ? song.name : 'NO SONG';
    $('bpm').value = Math.round(bpm * 10) / 10;
    $('song-info').textContent = song ? `${formatClock(song.duration)}  DETECTED ${song.detectedBpm}` : '';
  }
}
