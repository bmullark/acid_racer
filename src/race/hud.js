import { PIECES } from '../sim/pieces.js';
import { DRIFT_TIERS } from '../sim/drift.js';
import { clamp } from '../util/math.js';
import { MAX_ORBS } from '../sim/constants.js';
import { formatRaceTime } from '../util/format.js';
import { $, el, setHidden } from '../util/dom.js';
import { HudMessage } from './hudMessage.js';
import { radioDisplay, showOnRadio, songOnRadio } from '../ui/radioDisplay.js';

const WARN_AHEAD = 90;           // units: how far ahead we announce the next feature
const WARN_KINDS = ['jump', 'pipe', 'obst', 'pad'];

/** The race HUD: speed, position, timer, boost bar, pints, messages, countdown, results. */
export class Hud {
  constructor() {
    this.message = new HudMessage();
    this.dotsBuilt = false;
    this.radio = radioDisplay('in-race');
    $('race-ui').append(this.radio);
  }

  /** Clear state for a new race, and put the race's song on the radio card. */
  reset(song) {
    showOnRadio(this.radio, songOnRadio(song));
    this.message.clear();
    this.dotsBuilt = false;
    $('hud-dots').replaceChildren();
    setHidden($('results'), true);
    setHidden($('countdown'), false);
  }

  /** Show a message. `priority`: IMPORTANT ones (hudMessage.js) are not replaced by ordinary ones. */
  flash(text, seconds = 1.2, priority = 0) { this.message.show(text, seconds, priority); }
  setCountdown(text) { $('countdown').textContent = text; }
  hideCountdown(afterMs = 600) { setTimeout(() => setHidden($('countdown'), true), afterMs); }
  setCockpitOpacity(v) { $('cockpit').style.opacity = String(v); }

  /** Called every frame while a race is showing. */
  update({ dt, player, ships, ranking, track, time, finished, tempoScale, pints, songName, weapon, rhythm }) {
    const position = ranking.indexOf(player) + 1;
    $('hud-speed').textContent = String(Math.round(player.vs * tempoScale * 7)).padStart(3, '0');
    $('hud-pos').textContent = `${position}/${ships.length}`;
    $('hud-time').textContent = formatRaceTime(finished ? player.finishTime : time);
    $('hud-boost-fill').style.width = `${Math.round(Math.min(1, player.boostEnv) * 100)}%`;
    setHidden($('hud-pints-box'), !pints.total);
    $('hud-pints').textContent = `${pints.count}/${pints.total}`;
    this.updateProgress(ships, track, player);
    this.updateWeapon(weapon, player);
    this.updateOrbs(player);
    this.updateRhythm(rhythm);
    this.updateDrift(player);
    $('smoke-overlay').style.opacity = String(Math.min(1, player.slowT / 0.9) * 0.92);

    this.message.update(dt);
    $('hud-msg').textContent = this.message.text;
    $('hud-next').textContent = this.nextFeature(track, player.s);
    $('hud-song').textContent = songName;
    $('hud-hint').classList.toggle('dim', time > 8);
  }

  /** Pint pips toward the weapon: ● held, ○ still needed. */
  updateWeapon(def, player) {
    const held = Math.min(Math.floor(player.charge), def.cost);
    const ready = player.charge >= def.cost;
    $('hud-weapon-name').textContent = ready ? `${def.name}  [F+↓]` : def.name;
    $('hud-weapon').textContent = '●'.repeat(held) + '○'.repeat(def.cost - held);
    $('hud-weapon-box').classList.toggle('ready', ready);
  }

  /** Orb shots held: one ● per orb, up to MAX_ORBS. */
  updateOrbs(player) {
    const held = Math.min(Math.floor(player.orbs), MAX_ORBS);
    $('hud-orbs').textContent = '●'.repeat(held) + '○'.repeat(MAX_ORBS - held);
    $('hud-orbs-box').classList.toggle('ready', held > 0);
  }

  /** The drift meter fills toward the third tier; its colour is the tier you would release at. */
  updateDrift(player) {
    const d = player.drift;
    const fill = $('hud-drift-fill');
    fill.style.width = `${Math.round(Math.min(1, d.charge / DRIFT_TIERS[2]) * 100)}%`;
    fill.dataset.tier = String(d.on ? d.tier : 0);
    $('hud-drift-box').classList.toggle('on', d.on);
  }

  /** The BEAT box: your streak of snare taps, and how many you have hit. Hidden for songs without instrument data. */
  updateRhythm(rhythm) {
    setHidden($('hud-beat-box'), !rhythm.enabled);
    $('hud-beat').textContent = rhythm.streak > 1 ? `x${rhythm.streak}` : '-';
    $('hud-beat-sub').textContent = `${rhythm.hits}/${rhythm.total}`;
  }

  /** Full-screen warp streak when a portal is entered. */
  warpFlash() {
    const node = $('warp');
    node.classList.remove('go');
    void node.offsetWidth;                         // restart the CSS animation
    node.classList.add('go');
  }

  updateProgress(ships, track, player) {
    $('hud-prog-fill').style.width = `${clamp(player.s / track.length, 0, 1) * 100}%`;
    const dots = $('hud-dots');
    if (!this.dotsBuilt) {
      for (const s of ships) {
        const d = document.createElement('i');
        d.style.background = '#' + s.color.toString(16).padStart(6, '0');
        if (s.isPlayer) d.className = 'me';
        dots.appendChild(d);
      }
      this.dotsBuilt = true;
    }
    ships.forEach((s, i) => { dots.children[i].style.left = `${clamp(s.s / track.length, 0, 1) * 100}%`; });
  }

  /** "⤴ JUMP" style callout for the next special piece within range. */
  nextFeature(track, s) {
    for (let pi = track.pieceIndexAt(s); pi < track.pieces.length; pi++) {
      const away = track.pieceStart[pi] - s;
      if (away > WARN_AHEAD) break;
      if (away < 4) continue;
      const def = PIECES[track.pieces[pi].type];
      if (WARN_KINDS.includes(def.kind)) return `${def.glyph} ${def.name.toUpperCase()}`;
    }
    return '';
  }

  showResults(ranking) {
    const row = (tag, cells, cls = '') => el('tr', { class: cls }, ...cells.map((c) => el(tag, {}, String(c))));       // names come from other players: text, never HTML
    const rows = ranking.map((s, i) => row('td', [i + 1, s.name, s.finished ? formatRaceTime(s.finishTime) : 'DNF', s.trickScore || ''], s.isPlayer ? 'me' : ''));
    $('results-body').replaceChildren(el('table', {}, el('thead', {}, row('th', ['POS', 'PILOT', 'TIME', 'TRICKS'])), el('tbody', {}, ...rows)));
    setHidden($('results'), false);
  }
}
