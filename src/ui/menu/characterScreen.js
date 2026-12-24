import { el } from '../../util/dom.js';
import { CHARACTERS, CHARACTER_IDS, statBars } from '../../sim/characters.js';
import { orbLegend, orbChips } from './orbLegend.js';
import { copyChallengeLink } from '../../app/challengeLink.js';
import { nameField, setPlayerName } from './playerName.js';
import { toast } from '../toast.js';

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

/** Choose who to drive. Cards show the stats and which orbs the character is good with. */
export function characterScreen(menu) {
  const { app } = menu;
  let chosen = CHARACTERS[app.character] ? app.character : CHARACTER_IDS[0];
  const cards = new Map();
  const { league, online } = menu.pick;
  const name = online ? nameField(app.account.user?.name) : null;                 // everyone going online passes through here, invited or not

  const launch = () => {
    if (!online) { menu.startPickedRace(chosen); return; }
    if (!name.input.value.trim()) { toast('PICK A NAME FIRST SO THE OTHERS KNOW WHO YOU ARE'); name.input.focus(); return; }
    setPlayerName(name.input.value.trim());
    menu.connectOnline(chosen);
  };

  const select = (id) => {
    chosen = id;
    for (const [cid, card] of cards) card.classList.toggle('on', cid === id);
  };

  for (const id of CHARACTER_IDS) {
    const c = CHARACTERS[id];
    const bars = Object.entries(statBars(id)).map(([label, v]) =>
      el('div', { class: 'stat' }, el('span', {}, label), el('i', {}, el('u', { style: `width:${Math.round(v * 100)}%` }))));
    const card = el('button', { class: 'char-card', '--c': hex(c.color), '--a': hex(c.accent), onclick: () => select(id), ondblclick: () => launch() },
      el('div', { class: 'swatch' }),
      el('b', {}, c.name), el('small', {}, c.title),
      el('p', {}, c.blurb),
      el('div', { class: 'stats' }, ...bars),
      orbChips(id));
    cards.set(id, card);
  }
  select(chosen);

  const go = online === 'quick' ? 'FIND A RACE ▶' : online === 'create' ? (menu.pick.leagueSongs ? `OPEN ROOM · LEAGUE (${menu.pick.leagueSongs.length} RACES) ▶` : 'OPEN ROOM ▶') : online === 'join' ? `JOIN ROOM ${menu.pick.roomCode} ▶` : league ? `START LEAGUE (${league.courseIds.length} RACES) ▶` : 'RACE ▶';
  return el('div', { class: 'menu-screen chars' },
    el('h2', {}, `CHOOSE YOUR RACER · ${menu.pick.course ? menu.pick.course.name : online === 'quick' ? 'PUBLIC LOBBY' : `ROOM ${menu.pick.roomCode}`}`),
    name?.root,
    el('div', { class: 'char-grid' }, ...cards.values()),
    orbLegend(),
    el('div', { class: 'menu-row sticky' },
      menu.button(go, launch, 'go big'),
      online ? null : menu.button('COPY CHALLENGE LINK', () => copyChallengeLink(app, menu.pick.course, { character: chosen })),
      menu.button('◀ BACK', () => menu.show(online === 'quick' ? 'race' : online === 'join' ? 'join' : 'tracks', online === 'create' ? { online: true } : undefined))));
}
