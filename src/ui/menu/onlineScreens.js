import { el } from '../../util/dom.js';
import { CHARACTERS } from '../../sim/characters.js';
import { getPlayerName, setPlayerName } from './playerName.js';
import { roomLink } from '../../net/serverUrl.js';
import { toast } from '../toast.js';
import { roomLeaguePanel } from './roomLeague.js';

/** A text field for the racer's name, remembered between visits. */
function nameField() {
  const input = el('input', { class: 'menu-input', maxlength: '18', placeholder: 'YOUR NAME', value: getPlayerName() });
  input.oninput = () => setPlayerName(input.value);
  return el('label', { class: 'field' }, el('span', {}, 'YOUR NAME'), input);
}

/** RACE ONLINE: open a room, or join one with a code. */
export function onlineScreen(menu) {
  return el('div', { class: 'menu-screen online' },
    el('h2', {}, 'PRIVATE LOBBY'),
    el('p', { class: 'blurb' }, 'Head to head, live. Open a room and send the link, or enter a code a friend gave you.'),
    nameField(),
    el('div', { class: 'menu-list' },
      menu.button('OPEN A ROOM', () => menu.show('tracks', { online: true }), 'go big'),
      menu.button('JOIN WITH A CODE', () => menu.show('join'), 'big'),
      menu.button('◀ BACK', () => menu.show('race'))));
}

/** Type a room code. */
export function joinScreen(menu) {
  const input = el('input', { class: 'menu-input code', maxlength: '8', placeholder: 'ROOM CODE', autofocus: '' });
  input.oninput = () => { input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  const go = () => { if (input.value.length >= 3) menu.startJoin(input.value); };
  input.onkeydown = (e) => { if (e.key === 'Enter') go(); };
  return el('div', { class: 'menu-screen online' },
    el('h2', {}, 'JOIN A ROOM'),
    el('div', { class: 'menu-list' }, input,
      menu.button('JOIN ▶', go, 'go big'),
      menu.button('◀ BACK', () => menu.show('online'))));
}

/** The room: who is here, who is ready, and the start button for the host. */
export function lobbyScreen(menu) {
  const session = menu.online;
  if (!session || !session.room) return el('div', { class: 'menu-screen' }, el('h2', {}, 'CONNECTING…'));
  const { room } = session;
  const course = menu.pick.course;
  const racers = room.players.filter((p) => !p.spectator), watchers = room.players.filter((p) => p.spectator);
  const spectating = session.isSpectator;
  const underway = room.phase === 'countdown' || room.phase === 'racing';
  const rows = racers.map((p) => {
    const c = CHARACTERS[p.character];
    const status = room.public ? (p.ready ? 'READY' : 'LOADING…') : p.id === room.hostId ? (p.ready ? 'HOST · READY' : 'HOST · LOADING') : p.ready ? 'READY' : 'LOADING…';
    return el('tr', { class: p.id === room.you ? 'me' : '' },
      el('td', {}, p.name), el('td', {}, c ? c.name : ''), el('td', {}, room.phase === 'done' && p.finished ? `${(p.ms / 1000).toFixed(2)}s` : status));
  });
  const everyoneReady = racers.length >= 2 && racers.every((p) => p.ready);
  const link = roomLink(window.location, room.code);
  const actions = [];
  if (room.public) return publicLobby(menu, { room, racers, watchers, rows, spectating, underway, course });
  if (spectating && underway) actions.push(menu.button(course ? 'WATCH THE RACE ▶' : 'LOADING THE TRACK…', () => menu.watchRace(), course ? 'go big' : 'big dim'));
  if (spectating) actions.push(el('div', { class: 'blurb' }, underway ? 'A race is on. Watch it live, or wait here: you will join the next one.' : room.phase === 'done' ? 'The race is over. You will join the next one when the host starts a rematch.' : 'You will race in the next lobby.'));
  else if (room.phase === 'done' && session.isHost) actions.push(menu.button(nextLabel(room.league), () => session.rematch(), 'go big'), changeButton(menu));
  else if (room.phase === 'done') actions.push(el('div', { class: 'blurb' }, room.league && !room.league.done ? 'Waiting for the host to start the next race…' : 'Waiting for the host: a rematch, or a new track…'));
  else if (session.isHost) actions.push(menu.button(everyoneReady ? 'START RACE ▶' : racers.length < 2 ? 'WAITING FOR A FRIEND…' : 'WAITING FOR EVERYONE TO LOAD…', () => session.startRace(), everyoneReady ? 'go big' : 'big dim'), changeButton(menu));
  else actions.push(el('div', { class: 'blurb' }, 'Waiting for the host to start…'));
  actions.push(menu.button('COPY INVITE LINK', async () => {
    try { await navigator.clipboard.writeText(link); toast('Invite link copied: send it to a friend', 3000); } catch (e) { prompt('Copy this link:', link); }
  }));
  actions.push(menu.button('LEAVE ROOM', () => menu.leaveRoom()));
  return el('div', { class: 'menu-screen lobby' },
    el('h2', {}, `ROOM ${room.code}`),
    el('div', { class: 'lobby-track' }, course ? `TRACK · ${course.name}` : 'LOADING TRACK…'),
    roomLeaguePanel(room),
    watchers.length ? el('div', { class: 'lobby-watchers' }, `WATCHING: ${watchers.map((p) => p.name).join(', ')}`) : null,
    el('table', {}, el('thead', {}, el('tr', {}, ...['RACER', 'CHARACTER', 'STATUS'].map((h) => el('th', {}, h)))), el('tbody', {}, ...rows)),
    el('div', { class: 'menu-row' }, ...actions),
    menu.chat ? menu.chat.mount() : null);
}

/** The host's button after the results: the league's next race, or the same track again. */
const nextLabel = (league) => (league && !league.done ? 'NEXT RACE ▶' : league ? 'RACE THIS TRACK AGAIN ▶' : 'REMATCH ▶');

/** The host picks a different track, or a league, without anyone leaving the room. */
const changeButton = (menu) => menu.button('CHANGE TRACK', () => menu.show('tracks', { change: true }));

/**
 * The public lobby: strangers matched by the server. Nobody is host: the race starts by itself a few seconds
 * after two racers are ready, and the room returns here on a new track after the results. No invite link, no chat.
 */
function publicLobby(menu, { room, racers, watchers, rows, spectating, underway, course }) {
  const session = menu.online;
  const note = el('div', { class: 'blurb' });
  const describe = () => {
    if (spectating) return underway ? 'A race is on. Watch it live, or wait here: you join the next one.' : 'You race in the next lobby.';
    if (room.phase === 'done') return 'Race over. The next track loads in a moment…';
    if (underway) return 'Get ready…';
    if (!room.startsAt) return racers.length < 2 ? 'WAITING FOR MORE RACERS…' : 'WAITING FOR EVERYONE TO LOAD…';
    return `RACE STARTS IN ${Math.max(0, Math.ceil((room.startsAt - session.serverNow()) / 1000))}`;
  };
  const refresh = () => { note.textContent = describe(); if (!note.isConnected && timer) clearInterval(timer); };
  const timer = room.startsAt ? setInterval(refresh, 250) : null;
  refresh();
  const actions = [note];
  if (spectating && underway) actions.push(menu.button(course ? 'WATCH THE RACE ▶' : 'LOADING THE TRACK…', () => menu.watchRace(), course ? 'go big' : 'big dim'));
  actions.push(menu.button('LEAVE LOBBY', () => menu.leaveRoom()));
  return el('div', { class: 'menu-screen lobby' },
    el('h2', {}, 'PUBLIC LOBBY'),
    el('div', { class: 'lobby-track' }, course ? `TRACK · ${course.name}` : 'LOADING TRACK…'),
    watchers.length ? el('div', { class: 'lobby-watchers' }, `WATCHING: ${watchers.map((p) => p.name).join(', ')}`) : null,
    el('table', {}, el('thead', {}, el('tr', {}, ...['RACER', 'CHARACTER', 'STATUS'].map((h) => el('th', {}, h)))), el('tbody', {}, ...rows)),
    el('div', { class: 'menu-row' }, ...actions));
}
