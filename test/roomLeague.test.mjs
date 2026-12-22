import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { cleanLeagueSongs } from '../server/roomLeague.js';
import { COUNTDOWN_MS, MAX_LEAGUE_RACES } from '../src/net/protocol.js';
import { POINTS } from '../src/race/league.js';

function room() {
  const log = [];
  const r = new Room('ABCDE', { send: (id, message) => log.push({ to: id, ...message }) });
  r.join('host', { name: 'Robin', character: 'viper' }, { songId: 'oro-mo-bhadin' });
  r.join('guest', { name: 'Sam', character: 'paddy' });
  return { room: r, lastRoom: () => log.filter((m) => m.t === 'room' && m.to === 'guest').pop() };
}

/** Ready up, race, and finish in the given order. */
function race(r, order, t0) {
  for (const id of order) r.setReady(id, true);
  assert.equal(r.start('host', t0).ok, true);
  r.tick(t0 + COUNTDOWN_MS);
  order.forEach((id, i) => r.finish(id, 60000 + i * 1000, t0 + COUNTDOWN_MS + 61000 + i));
  assert.equal(r.phase, 'done');
}

test('cleanLeagueSongs: two or more library ids, no more than the cap', () => {
  assert.deepEqual(cleanLeagueSongs(['a', 'b']), ['a', 'b']);
  assert.equal(cleanLeagueSongs(['a']), null);
  assert.equal(cleanLeagueSongs(['a', '../x']), null);
  assert.equal(cleanLeagueSongs(Array.from({ length: MAX_LEAGUE_RACES + 1 }, (_, i) => `s${i}`)), null);
  assert.equal(cleanLeagueSongs('a,b'), null);
});

test('a private room races a league: points per race, the host moves on, the room message carries the table', () => {
  const { room: r, lastRoom } = room();
  assert.equal(r.startLeague('guest', ['mumbro-top', 'yu-ming-lush']), false, 'only the host starts a league');
  assert.equal(r.startLeague('host', ['mumbro-top', 'yu-ming-lush']), true);
  assert.deepEqual(r.course, { songId: 'mumbro-top' });
  assert.deepEqual(lastRoom().league, { races: 2, round: 0, done: false, standings: [] });

  race(r, ['guest', 'host'], 1000);
  assert.deepEqual(lastRoom().league.standings.map((s) => [s.name, s.points]), [['Sam', POINTS[0]], ['Robin', POINTS[1]]]);

  r.rematch('host');
  assert.equal(r.phase, 'lobby');
  assert.deepEqual(r.course, { songId: 'yu-ming-lush' }, 'the rematch is the next league race');

  race(r, ['host', 'guest'], 200000);
  const league = lastRoom().league;
  assert.equal(league.done, true);
  assert.deepEqual(league.standings.map((s) => s.points), [POINTS[0] + POINTS[1], POINTS[0] + POINTS[1]]);
  assert.equal(league.standings[0].name, 'Robin', 'a tie goes to the better latest finish');

  r.rematch('host');
  assert.equal(r.league, null, 'after the last race a rematch is a plain race on the same track');
  assert.deepEqual(r.course, { songId: 'yu-ming-lush' });
});

test('after a stand-alone race the host can change the track without leaving the room', () => {
  const { room: r, lastRoom } = room();
  race(r, ['host', 'guest'], 1000);
  r.setCourse('guest', { songId: 'mumbro-top' });
  assert.equal(r.phase, 'done', 'a guest cannot change it');
  r.setCourse('host', { songId: 'mumbro-top' });
  assert.equal(r.phase, 'lobby');
  assert.deepEqual(lastRoom().course, { songId: 'mumbro-top' });
  assert.ok([...r.players.values()].every((p) => !p.ready && !p.finished), 'everyone loads the new track');
});

test('picking a single track ends a league; nothing changes mid-race', () => {
  const { room: r } = room();
  r.startLeague('host', ['mumbro-top', 'yu-ming-lush']);
  r.setCourse('host', { songId: 'oro-mo-bhadin' });
  assert.equal(r.league, null);
  r.setReady('host', true); r.setReady('guest', true);
  r.start('host', 1000);
  assert.equal(r.startLeague('host', ['mumbro-top', 'yu-ming-lush']), false);
  r.setCourse('host', { songId: 'mumbro-top' });
  assert.deepEqual(r.course, { songId: 'oro-mo-bhadin' });
});
