import { el } from '../../util/dom.js';
import { formatClock } from '../../util/format.js';
import { libraryEntries } from '../../app/songLibrary.js';
import { trackName } from '../../race/course.js';

const SPANS = [1, 7, 30, 365];

/** An admin's view of the visitor numbers (server/analytics.js). */
export function statsScreen(menu, { days = 30 } = {}) {
  const body = el('div', { class: 'stats-body' }, el('p', { class: 'blurb' }, 'COUNTING…'));
  menu.app.account.request(`/stats?days=${days}`)
    .then((r) => body.replaceChildren(...report(r)))
    .catch((e) => body.replaceChildren(el('p', { class: 'blurb error' }, `COULD NOT GET THE NUMBERS: ${e.message.toUpperCase()}`)));
  return el('div', { class: 'menu-screen site-stats' },
    el('h2', {}, 'SITE STATS'),
    el('div', { class: 'menu-row' }, ...SPANS.map((d) => menu.button(d === 1 ? 'TODAY' : `${d} DAYS`, () => menu.show('stats', { days: d }), d === days ? 'go' : ''))),
    body,
    el('div', { class: 'menu-row' }, menu.button('◀ BACK', () => menu.show('account'))));
}

function report(r) {
  const label = (id) => {
    const entry = libraryEntries().find((e) => e.id === id);
    return entry ? trackName(entry) : id === 'builder' ? 'Built in the builder' : id;
  };
  const figure = (value, label) => el('div', { class: 'figure' }, el('b', {}, String(value)), el('span', {}, label));
  const list = (title, rows) => el('div', { class: 'tally' }, el('h3', {}, title),
    ...(rows.length ? rows.map(([name, n]) => el('div', { class: 'kv' }, el('span', {}, name), el('b', {}, String(n)))) : [el('div', { class: 'kv' }, el('span', {}, 'nothing yet'))]));
  return [
    el('div', { class: 'figures' },
      figure(r.visitors, 'VISITORS'), figure(r.visits, 'VISITS'), figure(formatClock(r.medianSeconds), 'MEDIAN STAY'), figure(r.races, 'RACES'), figure(r.finished, 'FINISHED')),
    el('p', { class: 'blurb' }, 'A visitor counts once a day, so someone back tomorrow counts again.'),
    el('div', { class: 'tallies' },
      list('TRACKS', r.tracks.map(([id, n]) => [label(id), n])), list('CAME FROM', r.sources), list('TIME ZONE', r.places), list('KIND OF RACE', r.modes), list('DEVICE', r.devices)),
  ];
}
