import { $, el, setHidden } from '../util/dom.js';
import { CHARACTERS } from '../sim/characters.js';
import { formatRaceTime } from '../util/format.js';
import { copyChallengeLink } from './challengeLink.js';
import { libraryEntries } from './songLibrary.js';
import { soundcloudUrl } from './credits.js';
import { listenLink } from '../ui/menu/musicScreen.js';

/**
 * What happens when a race ends: league points, a verdict against a friend's challenge time, and
 * the buttons on the results card (retry, next race, standings, challenge link, menu).
 */
export function bindRaceFlow(app) {
  app.race.onStart = (setup) => { if (!setup.spectate) app.visit.raceStarted(setup); };
  app.race.onResults = (ranking, player) => {
    const { setup } = app.race;
    if (player.finished && !setup.spectate) app.visit.raceFinished();
    const order = ranking.map((s) => s.character);
    if (setup.league && !setup.online && !setup.recorded) { setup.league.record(order); setup.recorded = true; }
    $('results-extra').replaceChildren(...extras(app, setup, player));
    $('results-actions').replaceChildren(...buttons(app, setup, player));
    setHidden($('results'), false);
  };
}

/** League progress, the challenge verdict, and where to hear the song. */
function extras(app, setup, player) {
  const out = [];
  const song = libraryEntries().find((e) => e.id === setup.course.songId);
  const href = song && soundcloudUrl(song);
  if (href) out.push(el('div', { class: 'note' }, `♫ ${song.name.toUpperCase()} `, listenLink(href)));
  if (setup.online) {
    const waiting = app.race.ships.some((s) => !s.finished && !(app.race.spectating && s === app.race.player));
    out.push(el('div', { class: 'note' }, waiting ? `ROOM ${setup.online.code} · WAITING FOR THE OTHERS TO FINISH…` : `ROOM ${setup.online.code} · RACE OVER`));
    return out;
  }
  const { league } = setup;
  if (league) {
    const top = league.standings().slice(0, 3).map((s, i) => `${i + 1}. ${CHARACTERS[s.id].name} ${s.points}`).join('   ');
    out.push(el('div', { class: 'note' }, `LEAGUE · RACE ${Math.min(league.round, league.courseIds.length)}/${league.courseIds.length} · ${top}`));
  }
  const c = app.challenge;
  if (c && c.timeMs && player.finished && c.songId === setup.course.id) {
    const diff = player.finishTime * 1000 - c.timeMs;
    out.push(el('div', { class: `note ${diff < 0 ? 'win' : ''}` }, diff < 0
      ? `YOU BEAT ${c.host} BY ${formatRaceTime(-diff / 1000)}`
      : `${c.host} IS AHEAD BY ${formatRaceTime(diff / 1000)}`));
  }
  return out;
}

function buttons(app, setup, player) {
  const { menu } = app;
  if (setup.online) {
    return [
      el('button', { class: 'go', onclick: () => menu.open('lobby') }, 'BACK TO THE LOBBY'),
      el('button', { onclick: () => app.exitRace() }, 'LEAVE ROOM'),
    ];
  }
  const list = [el('button', { class: 'go', onclick: () => app.race.restart() }, 'RETRY (R)')];       // R works here only, once the race is over
  if (setup.league) {
    list.unshift(setup.league.done
      ? el('button', { class: 'go', onclick: () => menu.open('standings') }, 'FINAL STANDINGS ▶')
      : el('button', { class: 'go', onclick: () => menu.open('standings') }, 'STANDINGS · NEXT RACE ▶'));
    list.splice(1, 1);                                        // no retry mid-league: the points are already banked
  }
  list.push(el('button', { onclick: () => copyChallengeLink(app, setup.course, { character: setup.character, timeMs: player.finished ? player.finishTime * 1000 : undefined }) }, 'CHALLENGE A FRIEND'));
  list.push(el('button', { onclick: () => app.exitRace() }, setup.from === 'build' ? 'BUILDER (ESC)' : 'MENU (ESC)'));
  return list;
}
