import { PIECES, PIECE_IDS } from '../sim/pieces.js';
import { el } from '../util/dom.js';
import { unitsToBeats } from '../sim/tempo.js';

const hotkeyLabel = (n) => (n < 9 ? String(n + 1) : n === 9 ? '0' : '');

/** Fill the left-hand palette with one button per piece. Clicking calls `onPick(pieceId)`. */
export function buildPiecePalette(container, onPick) {
  container.replaceChildren(...PIECE_IDS.map((id, n) => {
    const def = PIECES[id];
    const button = el('button', { class: 'piece-btn', title: `${def.name} - ${+unitsToBeats(def.len).toFixed(2)} beats`, '--c': def.color },
      el('span', { class: 'glyph' }, def.glyph),
      el('span', { class: 'nm' }, def.name),
      el('span', { class: 'key' }, hotkeyLabel(n)));
    button.addEventListener('click', () => onPick(id));
    return button;
  }));
}
