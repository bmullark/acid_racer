import { el } from '../../util/dom.js';
import { optedOut } from '../../net/visit.js';

/** What the site counts and keeps, in plain words. The detail is in docs/features/analytics.md. */
export function privacyScreen(menu) {
  const line = (...text) => el('p', {}, ...text);
  return el('div', { class: 'menu-screen privacy' },
    el('h2', {}, 'PRIVACY'),
    el('div', { class: 'prose' },
      line('No cookies, no ads, and nothing sent to anyone else.'),
      line('We count visits to see if anyone is playing: the site you came from, your time zone, phone or computer, the tracks you race and how long you stay. Your IP address is used for a moment to tell visitors apart that day. It is not saved with your visit, and nobody can be followed from one day to the next. The server also holds it in memory for up to an hour, to stop anyone flooding the place, and then forgets it. Visits are deleted after 400 days.'),
      line('Your name, sound settings and the track you are building are saved in your own browser so they are there next time. An account keeps your name and a scrambled password on our server.'),
      line('A private lobby is remembered by its code and track so the link works again. Names and chat are gone once everyone leaves.'),
      line(optedOut(navigator) ? 'Your browser asks not to be tracked, so this visit is not being counted.' : 'If your browser sends Do Not Track or Global Privacy Control, your visit is not counted at all.')),
    el('div', { class: 'menu-row' }, menu.button('◀ BACK', () => menu.show('main'))));
}
