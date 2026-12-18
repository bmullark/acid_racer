/**
 * Fullscreen for phones and tablets (and desktop, too).
 *
 * Android and desktop browsers support the Fullscreen API on any element. iPhone Safari does not, so there
 * the button is hidden and the page is made to behave when saved to the Home Screen instead
 * (apple-mobile-web-app-capable in index.html).
 */

const root = () => document.documentElement;

/** Can this browser take the page fullscreen? */
export const fullscreenSupported = () => !!(root().requestFullscreen || root().webkitRequestFullscreen);

export const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);

/**
 * Enter or leave fullscreen. Must be called from a tap or click (browsers insist).
 * Entering also asks for landscape, which only works while fullscreen and is silently ignored where unsupported.
 */
export async function toggleFullscreen() {
  try {
    if (isFullscreen()) {
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      screen.orientation?.unlock?.();
      return;
    }
    await (root().requestFullscreen || root().webkitRequestFullscreen).call(root());
    await screen.orientation?.lock?.('landscape').catch(() => {});
  } catch (e) { /* the browser said no: nothing useful to tell the player */ }
}

/**
 * A ready-made ⛶ button that toggles fullscreen and keeps its label in step. Null where unsupported.
 * `iconOnly` drops the word (the menu puts it in a corner); the title still names it.
 */
export function fullscreenButton({ iconOnly = false } = {}) {
  if (!fullscreenSupported()) return null;
  const button = document.createElement('button');
  button.className = iconOnly ? 'fs-btn icon' : 'fs-btn';
  const sync = () => {
    const on = isFullscreen();
    button.textContent = iconOnly ? (on ? '✕' : '⛶') : on ? '✕ FULLSCREEN' : '⛶ FULLSCREEN';
    button.title = on ? 'Leave fullscreen' : 'Fullscreen';
    button.setAttribute('aria-label', button.title);
  };
  button.addEventListener('click', () => toggleFullscreen());
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('webkitfullscreenchange', sync);
  sync();
  return button;
}
