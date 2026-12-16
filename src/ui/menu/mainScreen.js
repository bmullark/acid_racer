import { el } from '../../util/dom.js';
import { CHARACTERS } from '../../sim/characters.js';
import { formatRaceTime } from '../../util/format.js';

/** The landing page: RACE or BUILD TRACK, plus a banner if a friend's challenge link was opened. */
export function mainScreen(menu) {
  const { app } = menu;
  const items = [];
  const c = app.challenge;
  if (c) {
    const who = c.character && CHARACTERS[c.character] ? ` AS ${CHARACTERS[c.character].name}` : '';
    items.push(el('div', { class: 'challenge' },
      el('b', {}, `${c.host} CHALLENGES YOU`),
      el('span', {}, c.timeMs ? `Beat ${formatRaceTime(c.timeMs / 1000)}${who}` : 'Race the same track'),
      menu.button('ACCEPT ▶', () => menu.acceptChallenge(), 'go')));
  }
  if (app.roomInvite) {
    items.push(el('div', { class: 'challenge' },
      el('b', {}, `YOU'RE INVITED TO ROOM ${app.roomInvite}`),
      menu.button('JOIN ▶', () => { const code = app.roomInvite; app.roomInvite = null; menu.startJoin(code); }, 'go')));
  }
  items.push(
    menu.button('RACE', () => menu.show('tracks'), 'go big'),
    menu.button('RACE A FRIEND (ONLINE)', () => menu.show('online'), 'big'),
    menu.button('BUILD TRACK', () => app.setMode('build'), 'big'));
  return el('div', { class: 'menu-screen main' },
    el('div', { class: 'logo big' }, 'ACID', el('span', {}, 'RACER')),
    el('div', { class: 'tagline' }, 'THE ROAD PLAYS THE SONG'),
    el('div', { class: 'menu-list' }, ...items),
    el('div', { class: 'menu-foot' }, 'ARROWS STEER · SPACE HOP · F FIRE · ESC MENU'));
}
