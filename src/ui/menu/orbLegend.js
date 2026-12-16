import { el } from '../../util/dom.js';
import { CHARACTERS } from '../../sim/characters.js';

/** The song element each pickup follows, with the colour it has on the road. */
export const ORB_INFO = {
  hat: { label: 'HATS', cls: 'hat' },
  tap: { label: 'SNARE', cls: 'tap' },
  note: { label: 'MELODY', cls: 'note' },
  sub: { label: 'BASS', cls: 'sub' },
  pint: { label: 'PINTS', cls: 'pint' },
  orb: { label: 'ORBS', cls: 'orb' },
  wallpad: { label: 'WALL PADS', cls: 'orb' },
};

/** A character's strengths and weaknesses as chips: "HATS x1.7", "BASS x0.8". */
export function orbChips(id) {
  const orb = CHARACTERS[id].stats.orb;
  return el('div', { class: 'chips' }, ...Object.entries(orb).filter(([k]) => ORB_INFO[k]).sort((a, b) => b[1] - a[1]).map(([kind, power]) =>
    el('span', { class: `chip ${ORB_INFO[kind].cls} ${power < 1 ? 'weak' : ''}` }, `${ORB_INFO[kind].label} ×${power}`)));
}

/** A one-line key to the orb colours. */
export function orbLegend() {
  return el('div', { class: 'legend' }, ...['hat', 'tap', 'note', 'sub'].map((k) => el('span', { class: `chip ${ORB_INFO[k].cls}` }, `${ORB_INFO[k].label} ORB`)),
    el('span', { class: 'legend-note' }, 'Orbs follow the song: collect them in time'));
}
