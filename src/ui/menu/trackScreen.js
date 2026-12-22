import { el } from '../../util/dom.js';
import { THEMES } from '../../gfx/themes.js';
import { formatClock } from '../../util/format.js';

const SPRINT = 3;

/**
 * Pick a track (or a league). One card per library song, plus the track in the builder.
 * props.online: opening a private room · props.change: the host picking what the room races next.
 */
export function trackScreen(menu, props = {}) {
  const { online = false, change = false } = props;
  const pickTrack = change ? (id, label) => menu.changeRoomTrack(id, label) : online ? (id, label) => menu.chooseOnlineTrack(id, label) : (id, label) => menu.chooseTrack(id, label);
  const pickLeague = change ? (ids, label) => menu.changeRoomLeague(ids, label) : online ? (ids, label) => menu.chooseOnlineLeague(ids, label) : (ids, label) => menu.startLeague(ids, label);
  const entries = menu.tracksByLength();
  const cards = entries.map((e) => {
    const theme = THEMES[e.theme || 'acid'] || THEMES.acid;
    const length = e.beats && e.bpm ? formatClock((e.beats * 60) / e.bpm) : '';
    return el('button', { class: 'track-card', onclick: () => pickTrack(e.id, e.name.toUpperCase()) },
      el('b', {}, e.name.toUpperCase()),
      el('span', {}, `${e.bpm ? `${Math.round(e.bpm)} BPM` : ''}${length ? ` · ${length}` : ''}`),
      el('em', {}, theme.name));
  });
  cards.push(el('button', { class: 'track-card mine', onclick: () => pickTrack('builder', 'YOUR TRACK') },
    el('b', {}, 'YOUR TRACK'), el('span', {}, menu.app.project.name || 'from the builder'), el('em', {}, 'BUILDER')));

  const ids = entries.map((e) => e.id);
  const back = change ? () => menu.show('lobby') : online ? () => menu.show('online') : () => menu.show('race');
  return el('div', { class: 'menu-screen tracks' },
    el('h2', {}, change ? 'WHAT DOES THE ROOM RACE NEXT?' : online ? 'CHOOSE A TRACK FOR THE ROOM' : 'CHOOSE A TRACK'),
    el('div', { class: 'track-grid' }, ...cards),
    el('div', { class: 'menu-row' },
      menu.button(`LEAGUE · ALL ${ids.length} TRACKS`, () => pickLeague(ids, 'LEAGUE'), 'go'),
      menu.button(`SPRINT LEAGUE · ${SPRINT} SHORTEST`, () => pickLeague(ids.slice(0, SPRINT), 'SPRINT LEAGUE')),
      menu.button('◀ BACK', back)));
}
