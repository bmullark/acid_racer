import { isTouchDevice } from './touchControls.js';

/**
 * Is the builder in its compact layout (styles/builder-compact.css)? Yes on anything touched rather than
 * clicked, and in a window too small for the desktop panels. The answer is the class `compact` on <body>,
 * so this is the one place that knows the sizes.
 */
const small = window.matchMedia('(max-width: 900px), (max-height: 560px)');

export const isCompact = () => document.body.classList.contains('compact');

export function watchCompact(onChange) {
  const sync = () => { document.body.classList.toggle('compact', small.matches || isTouchDevice()); onChange(); };
  small.addEventListener('change', sync);
  sync();
}
