import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { cleanChatText, MAX_CHAT_LENGTH, CHAT_MIN_INTERVAL_MS, CHAT_HISTORY } from '../src/net/protocol.js';

function makeRoom() {
  const log = [];
  const room = new Room('ABCDE', { send: (id, message) => log.push({ to: id, ...message }) });
  room.join('a', { name: 'Robin', character: 'viper' }, { songId: 'oro-mo-bhadin' });
  room.join('b', { name: 'Sam', character: 'paddy' });
  log.length = 0;
  return { room, chats: (to) => log.filter((m) => m.t === 'chat' && (!to || m.to === to)) };
}

test('cleanChatText strips control characters, collapses spaces and caps the length', () => {
  assert.equal(cleanChatText('  hi\u0000   there\n friend  '), 'hi there friend');
  assert.equal(cleanChatText('x'.repeat(MAX_CHAT_LENGTH + 50)).length, MAX_CHAT_LENGTH);
  assert.equal(cleanChatText(null), '');
  assert.equal(cleanChatText('   '), '');
});

test('a chat line reaches everyone in the room, sender included, tagged with the sender', () => {
  const { room, chats } = makeRoom();
  assert.equal(room.chat('a', 'ready when you are', 1000), true);
  for (const id of ['a', 'b']) {
    const [m] = chats(id);
    assert.deepEqual(m.messages.map(({ id: from, name, text }) => ({ from, name, text })), [{ from: 'a', name: 'Robin', text: 'ready when you are' }]);
  }
});

test('empty lines are dropped and chatting too fast is ignored', () => {
  const { room, chats } = makeRoom();
  assert.equal(room.chat('a', '   ', 1000), false);
  assert.equal(room.chat('a', 'one', 1000), true);
  assert.equal(room.chat('a', 'two', 1000 + CHAT_MIN_INTERVAL_MS - 1), false);
  assert.equal(room.chat('a', 'three', 1000 + CHAT_MIN_INTERVAL_MS), true);
  assert.equal(chats('b').length, 2);
});

test('someone who is not in the room cannot chat', () => {
  const { room, chats } = makeRoom();
  assert.equal(room.chat('stranger', 'hello?', 1000), false);
  assert.equal(chats().length, 0);
});

test('a late joiner is sent the recent history, capped', () => {
  const { room } = makeRoom();
  for (let i = 0; i < CHAT_HISTORY + 10; i++) room.chat('a', `line ${i}`, i * 1000);
  const log = [];
  room.send = (id, message) => log.push({ to: id, ...message });
  room.join('c', { name: 'Late', character: 'viper' });
  const history = log.find((m) => m.t === 'chat' && m.to === 'c');
  assert.equal(history.messages.length, CHAT_HISTORY);
  assert.equal(history.messages.at(-1).text, `line ${CHAT_HISTORY + 9}`);
});
