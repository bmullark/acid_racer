import { el } from '../../util/dom.js';

/** A private room's league table (from the room message), or null when the room races single tracks. */
export function roomLeaguePanel(room) {
  const { league } = room;
  if (!league) return null;
  const heading = league.done ? 'LEAGUE · FINAL STANDINGS'
    : room.phase === 'done' ? `LEAGUE · AFTER RACE ${league.round} OF ${league.races}`
      : `LEAGUE · RACE ${league.round + 1} OF ${league.races}`;
  const rows = league.standings.map((s, i) => el('tr', { class: s.id === room.you ? 'me' : '' },
    el('td', {}, String(i + 1)), el('td', {}, s.name), el('td', {}, String(s.wins)), el('td', {}, String(s.points))));
  return el('div', { class: 'room-league' },
    el('div', { class: 'lobby-track' }, heading),
    rows.length ? el('table', {}, el('thead', {}, el('tr', {}, ...['POS', 'RACER', 'WINS', 'POINTS'].map((h) => el('th', {}, h)))), el('tbody', {}, ...rows)) : null,
    league.done && league.standings.length ? el('div', { class: 'champion' }, `${league.standings[0].name} WINS THE LEAGUE`) : null);
}
