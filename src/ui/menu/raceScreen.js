import { el } from '../../util/dom.js';

const SHOW_COUNT_FROM = 3;            // "1 ONLINE" reads as an empty room, so small numbers are not shown

/** RACE: on your own against the AI, a private room for friends, or the public lobby (with how many are online). */
export function raceScreen(menu) {
  const publicButton = menu.button('PUBLIC LOBBY', () => menu.startQuick(), 'big');
  const count = el('small', { class: 'online-count' });
  publicButton.append(count);
  let shown = false;                                          // the first call comes before the button is on the page
  const unwatch = menu.app.presence.watch((online) => {
    if (shown && !publicButton.isConnected) { unwatch(); return; }
    shown = true;
    count.textContent = online >= SHOW_COUNT_FROM ? `${online} ONLINE` : '';
  });
  return el('div', { class: 'menu-screen race' },
    el('h2', {}, 'RACE'),
    el('div', { class: 'menu-list' },
      menu.button('QUICK RACE', () => menu.show('tracks'), 'go big'),
      menu.button('PRIVATE LOBBY', () => menu.show('online'), 'big'),
      publicButton,
      menu.button('◀ BACK', () => menu.show('main'))));
}
