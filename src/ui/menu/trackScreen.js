import { el } from '../../util/dom.js';
import { THEMES } from '../../gfx/themes.js';
import { formatClock } from '../../util/format.js';

const SPRINT = 3;

/** Pick a track (or a league). One card per library song, plus the track in the builder. */
export function trackScreen(menu, props = {}) {
  const online = !!props.online;
  const entries = menu.tracksByLength();
  const cards = entries.map((e) => {
    const theme = THEMES[e.theme || 'acid'] || THEMES.acid;
    const length = e.beats && e.bpm ? formatClock((e.beats * 60) / e.bpm) : '';
    return el('button', { class: 'track-card', onclick: () => (online ? menu.chooseOnlineTrack(e.id, e.name.toUpperCase()) : menu.chooseTrack(e.id, e.name.toUpperCase())) },
      el('b', {}, e.name.toUpperCase()),
      el('span', {}, `${e.bpm ? `${Math.round(e.bpm)} BPM` : ''}${length ? ` · ${length}` : ''}`),
      el('em', {}, theme.name));
  });
  cards.push(el('button', { class: 'track-card mine', onclick: () => (online ? menu.chooseOnlineTrack('builder', 'YOUR TRACK') : menu.chooseTrack('builder', 'YOUR TRACK')) },
    el('b', {}, 'YOUR TRACK'), el('span', {}, menu.app.project.name || 'from the builder'), el('em', {}, 'BUILDER')));

  const ids = entries.map((e) => e.id);
  return el('div', { class: 'menu-screen tracks' },
    el('h2', {}, online ? 'CHOOSE A TRACK FOR THE ROOM' : 'CHOOSE A TRACK'),
    el('div', { class: 'track-grid' }, ...cards),
    el('div', { class: 'menu-row' },
      ...(online
        ? [menu.button('◀ BACK', () => menu.show('online'))]
        : [menu.button(`LEAGUE · ALL ${ids.length} TRACKS`, () => menu.startLeague(ids, 'LEAGUE'), 'go'),
          menu.button(`SPRINT LEAGUE · ${SPRINT} SHORTEST`, () => menu.startLeague(ids.slice(0, SPRINT), 'SPRINT LEAGUE')),
          menu.button('◀ BACK', () => menu.show('race'))])));
}
