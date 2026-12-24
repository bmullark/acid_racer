import { el } from '../../util/dom.js';
import { CHARACTERS } from '../../sim/characters.js';
import { formatRaceTime } from '../../util/format.js';
import { fullscreenButton } from '../fullscreen.js';
import { isTouchDevice } from '../touchControls.js';
import { radioDisplay, showOnRadio } from '../radioDisplay.js';
import { accountLink } from './accountScreen.js';
import { SOURCE_URL } from '../../app/credits.js';

/** The landing page: RACE or BUILD TRACK, plus a banner if a friend's challenge or room link was opened. */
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
      el('b', {}, app.roomInvite.dropped ? `YOU DROPPED OUT OF ROOM ${app.roomInvite.code}` : `YOU'RE INVITED TO ROOM ${app.roomInvite.code}`),
      menu.button(app.roomInvite.dropped ? 'REJOIN ▶' : 'JOIN ▶', () => { const { code } = app.roomInvite; app.roomInvite = null; menu.startJoin(code); }, 'go')));
  }
  items.push(
    menu.button('RACE', () => menu.show('race'), 'go big'),
    menu.button('BUILD TRACK', () => app.setMode('build'), 'big'));
  return el('div', { class: 'menu-screen main' },
    fullscreenButton({ iconOnly: true }),
    landingRadio(app.radio),
    el('div', { class: 'logo big' }, 'ACID', el('span', {}, 'RACER')),
    el('div', { class: 'menu-list' }, ...items),
    el('div', { class: 'menu-foot' },
      el('div', {}, isTouchDevice() ? 'LEFT THUMB STEERS · RIGHT THUMB DRIFTS, HOPS AND FIRES · TURN YOUR PHONE SIDEWAYS' : 'ARROWS STEER · SPACE HOP · F ORB SHOT · F+↓ REAR WEAPON · ESC MENU'),
      el('div', { class: 'foot-links' },
        accountLink(menu),
        el('button', { class: 'foot-link', onclick: () => menu.show('sound') }, 'SOUND'),
        el('button', { class: 'foot-link', onclick: () => menu.show('music') }, 'MUSIC & CREDITS'),
        el('button', { class: 'foot-link', onclick: () => menu.show('privacy') }, 'PRIVACY'),
        el('a', { class: 'foot-link', href: SOURCE_URL, target: '_blank', rel: 'noopener noreferrer' }, 'GITHUB ↗'))));
}

/** The radio card, following the menu radio until the landing page is left. */
function landingRadio(radio) {
  const node = radioDisplay('landing');
  let shown = false;                                          // the first call comes before the card is on the page
  const unwatch = radio.watch((r) => {
    if (shown && !node.isConnected) { unwatch(); return; }
    shown = true;
    showOnRadio(node, r.now, { playing: r.playing, hint: r.blocked ? 'TAP TO TUNE IN' : '' });
  });
  return node;
}
