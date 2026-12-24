import { $, el, setHidden } from '../util/dom.js';
import { isCompact, watchCompact } from './compact.js';
import { toast } from './toast.js';

const DRAWERS = { pieces: 'PIECES', edit: 'EDIT', world: 'WORLD' };
const GREETING = 'TAP A PIECE TO ADD IT · DRAG TO TURN · TWO FINGERS TO MOVE AND ZOOM';
const KEEP_SHEET_OPEN = new Set(['btn-half', 'btn-double', 'btn-rez']);      // taps you make several of

/**
 * The compact builder's own controls: buttons for what the desktop does with keys, tabs that choose the one
 * drawer on show (or none, for a bigger view), and the ☰ sheet that holds the rest of the top bar.
 * The panels themselves are the desktop's; styles/builder-compact.css lays them out from `body[data-drawer]`.
 */
export class BuilderDock {
  constructor(editor) {
    this.editor = editor;
    this.greeted = false;
    const tool = (label, title, onclick) => el('button', { title, 'aria-label': title, onclick }, label);
    this.undo = tool('UNDO', 'Undo', () => editor.project.undo());
    this.redo = tool('REDO', 'Redo', () => editor.project.redo());
    this.remove = tool('DEL', 'Remove the selected piece', () => editor.deleteSelected());
    this.remove.classList.add('danger');
    this.previous = tool('◀', 'Select the previous piece', () => editor.select(Math.max(0, editor.selected - 1)));
    this.next = tool('▶', 'Select the next piece', () => editor.select(editor.selected + 1));
    $('build-tools').replaceChildren(this.previous, this.next, this.undo, this.redo, this.remove, tool('FIT', 'See the whole track', () => editor.fitAll()));

    this.tabs = Object.entries(DRAWERS).map(([id, label]) => el('button', { 'data-tab': id, onclick: () => this.open(this.drawer === id ? '' : id) }, label));
    $('build-tabs').replaceChildren(...this.tabs);
    this.bindSheet();
    this.open('pieces');
    watchCompact(() => this.open(this.drawer));
  }

  get drawer() { return document.body.dataset.drawer; }

  open(drawer) {
    document.body.dataset.drawer = drawer;
    for (const tab of this.tabs) tab.setAttribute('aria-pressed', tab.dataset.tab === drawer);
    if (isCompact()) $('world-panel').open = drawer === 'world';
  }

  bindSheet() {
    const sheet = $('topbar-more'), toggle = $('btn-more');
    this.setSheet = (on) => { sheet.classList.toggle('open', on); toggle.setAttribute('aria-expanded', on); if (on) setHidden($('toast'), true); };
    toggle.onclick = () => this.setSheet(!sheet.classList.contains('open'));
    sheet.addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON' && !KEEP_SHEET_OPEN.has(e.target.id)) this.setSheet(false); });
    $('song-lib').addEventListener('change', () => this.setSheet(false));
    document.addEventListener('pointerdown', (e) => { if (!$('topbar').contains(e.target)) this.setSheet(false); });
  }

  /** The builder has just been opened. */
  greet() {
    if (this.greeted || !isCompact()) return;
    this.greeted = true;
    toast(GREETING, 5000);
  }

  /** The builder has just been closed: don't leave its hint hanging over the race. */
  leave() {
    this.setSheet(false);
    if ($('toast').textContent === GREETING) setHidden($('toast'), true);
  }

  render() {
    const { project, selected } = this.editor;
    this.undo.disabled = !project.undoStack.length;
    this.redo.disabled = !project.redoStack.length;
    this.remove.disabled = selected < 0;
    this.previous.disabled = selected <= 0;
    this.next.disabled = selected >= project.pieces.length - 1;
    this.tabs[1].textContent = selected < 0 ? DRAWERS.edit : `${DRAWERS.edit} #${selected + 1}`;
  }
}
