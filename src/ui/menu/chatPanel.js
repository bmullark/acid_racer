import { el } from '../../util/dom.js';
import { MAX_CHAT_LENGTH } from '../../net/protocol.js';

/**
 * The lobby chat: a scrolling log and a text box.
 *
 * The lobby screen is rebuilt every time the room changes (someone readies, someone joins), so the panel is
 * made once per session and its DOM node is moved into each new lobby. That keeps what you were typing, and
 * the scroll position. Text goes in with textContent, never as HTML, so a chat line cannot inject markup.
 */
export class ChatPanel {
  /** @param {import('../../net/session.js').OnlineSession} session */
  constructor(session) {
    this.session = session;
    this.log = el('div', { class: 'chat-log' });
    this.input = el('input', { class: 'chat-input', maxlength: String(MAX_CHAT_LENGTH), placeholder: 'SAY SOMETHING…', autocomplete: 'off', enterkeyhint: 'send' });
    const send = () => { session.sendChat(this.input.value); this.input.value = ''; };
    this.input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') send(); });   // keep typing away from the game's hotkeys
    this.root = el('div', { class: 'chat' }, this.log, el('div', { class: 'chat-row' }, this.input, el('button', { class: 'chat-send', onclick: send }, 'SEND')));
    for (const line of session.chatLog) this.addLine(line);
    this.stop = session.on('chat', (m) => m.messages.forEach((line) => this.addLine(line)));
  }

  addLine({ id, name, text }) {
    const stuck = this.log.scrollTop + this.log.clientHeight >= this.log.scrollHeight - 8;
    const mine = id === this.session.you;
    this.log.append(el('div', { class: mine ? 'chat-line me' : 'chat-line' }, el('b', {}, name), el('span', {}, text)));
    while (this.log.childElementCount > 80) this.log.firstChild.remove();
    if (stuck) this.log.scrollTop = this.log.scrollHeight;
  }

  /** The element to place in a freshly built lobby. Keeps keyboard focus if the box had it. */
  mount() {
    const hadFocus = document.activeElement === this.input;
    if (hadFocus) queueMicrotask(() => this.input.focus());
    return this.root;
  }

  dispose() { this.stop(); }
}
