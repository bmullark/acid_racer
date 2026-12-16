import { el } from '../../util/dom.js';
import { CHARACTERS } from '../../sim/characters.js';

/** League table, shown between races and at the end. */
export function standingsScreen(menu) {
  const league = menu.app.league;
  const rows = league.standings().map((s, i) => el('tr', { class: s.id === menu.app.character ? 'me' : '' },
    el('td', {}, String(i + 1)), el('td', {}, CHARACTERS[s.id].name), el('td', {}, String(s.wins)), el('td', {}, String(s.points))));
  const done = league.done;
  return el('div', { class: 'menu-screen standings' },
    el('h2', {}, done ? 'FINAL STANDINGS' : `STANDINGS · AFTER RACE ${league.round} OF ${league.courseIds.length}`),
    el('table', {}, el('thead', {}, el('tr', {}, ...['POS', 'RACER', 'WINS', 'POINTS'].map((h) => el('th', {}, h)))), el('tbody', {}, ...rows)),
    done ? el('div', { class: 'champion' }, `${CHARACTERS[league.standings()[0].id].name} WINS THE LEAGUE`) : null,
    el('div', { class: 'menu-row' },
      done ? menu.button('MENU', () => menu.open('main'), 'go') : menu.button('NEXT RACE ▶', () => menu.nextLeagueRace(), 'go'),
      done ? null : menu.button('QUIT LEAGUE', () => { menu.app.league = null; menu.open('main'); })));
}
