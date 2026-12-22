import { el } from '../../util/dom.js';
import { CHARACTERS, CHARACTER_IDS, statBars } from '../../sim/characters.js';
import { orbLegend, orbChips } from './orbLegend.js';
import { copyChallengeLink } from '../../app/challengeLink.js';

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

/** Choose who to drive. Cards show the stats and which orbs the character is good with. */
export function characterScreen(menu) {
  const { app } = menu;
  let chosen = CHARACTERS[app.character] ? app.character : CHARACTER_IDS[0];
  const cards = new Map();

  const select = (id) => {
    chosen = id;
    for (const [cid, card] of cards) card.classList.toggle('on', cid === id);
  };

  for (const id of CHARACTER_IDS) {
    const c = CHARACTERS[id];
    const bars = Object.entries(statBars(id)).map(([label, v]) =>
      el('div', { class: 'stat' }, el('span', {}, label), el('i', {}, el('u', { style: `width:${Math.round(v * 100)}%` }))));
    const card = el('button', { class: 'char-card', '--c': hex(c.color), '--a': hex(c.accent), onclick: () => select(id), ondblclick: () => (menu.pick.online ? menu.connectOnline(id) : menu.startPickedRace(id)) },
      el('div', { class: 'swatch' }),
      el('b', {}, c.name), el('small', {}, c.title),
      el('p', {}, c.blurb),
      el('div', { class: 'stats' }, ...bars),
      orbChips(id));
    cards.set(id, card);
  }
  select(chosen);

  const { league, online } = menu.pick;
  const go = online === 'quick' ? 'FIND A RACE ▶' : online === 'create' ? (menu.pick.leagueSongs ? `OPEN ROOM · LEAGUE (${menu.pick.leagueSongs.length} RACES) ▶` : 'OPEN ROOM ▶') : online === 'join' ? `JOIN ROOM ${menu.pick.roomCode} ▶` : league ? `START LEAGUE (${league.courseIds.length} RACES) ▶` : 'RACE ▶';
  const launch = () => (online ? menu.connectOnline(chosen) : menu.startPickedRace(chosen));
  return el('div', { class: 'menu-screen chars' },
    el('h2', {}, `CHOOSE YOUR RACER · ${menu.pick.course ? menu.pick.course.name : online === 'quick' ? 'PUBLIC LOBBY' : `ROOM ${menu.pick.roomCode}`}`),
    el('div', { class: 'char-grid' }, ...cards.values()),
    orbLegend(),
    el('div', { class: 'menu-row' },
      menu.button(go, launch, 'go big'),
      online ? null : menu.button('COPY CHALLENGE LINK', () => copyChallengeLink(app, menu.pick.course, { character: chosen })),
      menu.button('◀ BACK', () => menu.show(online === 'quick' ? 'race' : online === 'join' ? 'join' : 'tracks', online === 'create' ? { online: true } : undefined))));
}
