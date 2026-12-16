import { PIECE_IDS } from '../sim/pieces.js';

/**
 * Builder keyboard shortcuts.
 *   1-9, 0  add a piece        arrows  select        [ ]  move
 *   Del     remove             F       fit view      Space  preview
 *   Cmd/Ctrl+Z  undo (+Shift = redo)
 */
export function bindHotkeys(editor) {
  window.addEventListener('keydown', (e) => {
    if (!editor.active || ['INPUT', 'SELECT'].includes(e.target.tagName)) return;
    const key = e.key;
    if (key === 'ArrowLeft') editor.select(Math.max(0, editor.selected - 1));
    else if (key === 'ArrowRight') editor.select(Math.min(editor.project.pieces.length - 1, editor.selected + 1));
    else if (key === 'Delete' || key === 'Backspace') editor.deleteSelected();
    else if ((e.metaKey || e.ctrlKey) && key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) editor.project.redo(); else editor.project.undo(); }
    else if (key === '[') editor.moveSelected(-1);
    else if (key === ']') editor.moveSelected(1);
    else if (/^[0-9]$/.test(key)) {
      const id = PIECE_IDS[key === '0' ? 9 : Number(key) - 1];
      if (id) editor.addPiece(id);
    } else if (key.toLowerCase() === 'f') editor.fitAll();
    else if (key === ' ') { e.preventDefault(); editor.togglePreview(); }
  });
}
