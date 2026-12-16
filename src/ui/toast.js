import { $, setHidden } from '../util/dom.js';

let timer;

/** Flash a short message at the bottom of the screen. */
export function toast(message, ms = 2400) {
  const node = $('toast');
  node.textContent = message;
  setHidden(node, false);
  clearTimeout(timer);
  timer = setTimeout(() => setHidden(node, true), ms);
}
