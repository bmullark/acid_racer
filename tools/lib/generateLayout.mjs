/**
 * Generate a starter track for a song: as long as the song, spicier where the
 * arrangement is denser, calmer around the pints. A hand-built layout in
 * tools/layouts/<id>.mjs always wins over this.
 */
import { UNITS_PER_BEAT } from '../../src/sim/constants.js';

const BIN_BEATS = 8;
const PIECE_LEN = { straight: 40, short: 20, left45: 40, right45: 40, left90: 60, right90: 60, hillup: 40, hilldown: 40, jump: 80, booster: 40, wallride: 60, gauntlet: 40 };

// [piece, weight] tables by arrangement density
const CALM = [['straight', 5], ['short', 2], ['left45', 2], ['right45', 2], ['hillup', 1], ['hilldown', 1]];
const MEDIUM = [['straight', 4], ['left45', 2], ['right45', 2], ['left90', 1], ['right90', 1], ['wallride', 2], ['booster', 2], ['hillup', 1], ['hilldown', 1], ['jump', 1]];
const BUSY = [['straight', 2], ['left45', 2], ['right45', 2], ['left90', 2], ['right90', 2], ['wallride', 3], ['booster', 3], ['jump', 2], ['gauntlet', 1], ['hillup', 1], ['hilldown', 1]];

/** How many clips are alive in each 8-beat bin (one-shot hits ignored), normalised 0..1. */
function arrangementDensity(clips, totalBeats) {
  const bins = Math.ceil(totalBeats / BIN_BEATS);
  const density = new Float32Array(bins);
  for (const c of clips) {
    if (c.end - c.start < 0.25) continue;
    for (let b = Math.floor(c.start / BIN_BEATS); b <= Math.floor((c.end - 1e-6) / BIN_BEATS) && b < bins; b++) density[b]++;
  }
  const max = Math.max(...density) || 1;
  return density.map((d) => d / max);
}

function weightedPick(table, rnd) {
  const total = table.reduce((a, [, w]) => a + w, 0);
  let r = rnd() * total;
  for (const [piece, w] of table) if ((r -= w) <= 0) return piece;
  return table[0][0];
}

/** @returns {{type: string, zone: string, items?: string}[]} pieces summing to the song length */
export function generateLayout({ clips, cues, totalBeats }) {
  const density = arrangementDensity(clips, totalBeats);
  const drinks = cues.filter((c) => c.kind === 'drink').map((c) => c.beat);
  const firstDrink = drinks.length ? Math.min(...drinks) : Infinity;
  const lastDrink = drinks.length ? Math.max(...drinks) : -Infinity;

  let seed = 1234567;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

  const targetUnits = Math.round((totalBeats * UNITS_PER_BEAT) / 20) * 20;
  const layout = [];
  let units = 0, heading = 0, rise = 0, sinceJump = 99;
  while (units < targetUnits) {
    const beat = units / UNITS_PER_BEAT;                     // song beats, like the clips and cues
    const d = density[Math.min(density.length - 1, Math.floor(beat / BIN_BEATS))];
    const nearPints = beat > firstDrink - 12 && beat < lastDrink + 6;
    const remaining = targetUnits - units;
    let table = d < 0.35 ? CALM : d < 0.7 ? MEDIUM : BUSY;
    if (nearPints) table = table.filter(([t]) => t !== 'gauntlet');

    let type = weightedPick(table, rnd);
    // keep the circuit from spiralling: bias turns back toward heading 0, hills toward level
    if (/left|right/.test(type)) {
      const turn = (type.startsWith('left') ? 1 : -1) * (type.endsWith('90') ? 2 : 1);
      if (Math.abs(heading + turn) > 3 && rnd() < 0.85) type = type.replace(/^(left|right)/, turn > 0 ? 'right' : 'left');
    }
    if (type === 'hillup' && rise > 0) type = 'hilldown';
    if (type === 'hilldown' && rise < 0) type = 'hillup';
    if (type === 'jump' && (sinceJump < 6 || remaining < 200)) type = 'straight';
    if (PIECE_LEN[type] > remaining) type = remaining >= 40 ? 'straight' : 'short';

    heading += { left45: 1, right45: -1, left90: 2, right90: -2 }[type] || 0;
    rise += { hillup: 1, hilldown: -1 }[type] || 0;
    sinceJump = type === 'jump' ? 0 : sinceJump + 1;
    const orbs = type === 'straight' && rnd() < (nearPints ? 0.12 : 0.2);
    layout.push(orbs ? { type, zone: 'none', items: 'orbs' } : { type, zone: 'none' });
    units += PIECE_LEN[type];
  }
  return layout;
}
