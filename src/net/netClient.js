import { ClockSync } from './clockSync.js';
import { PROTOCOL_VERSION } from './protocol.js';

const PING_COUNT = 8;
const PING_GAP_MS = 120;
const PING_EVERY_MS = 5000;

/**
 * A WebSocket to the race server: JSON messages in and out, a clock estimate, and tiny event handlers.
 * It knows nothing about rooms or races (that is net/session.js).
 */
export class NetClient {
  constructor(WebSocketImpl = WebSocket, now = () => performance.now() + performance.timeOrigin) {
    this.WebSocketImpl = WebSocketImpl;
    this.now = now;
    this.clock = new ClockSync();
    this.handlers = new Map();
    this.pings = new Map();
    this.pingId = 0;
    this.ws = null;
  }

  get connected() { return !!this.ws && this.ws.readyState === 1; }

  /** Open the socket; resolves when it is open and the clock has a first estimate. */
  connect(url) {
    return new Promise((resolve, reject) => {
      const ws = new this.WebSocketImpl(url);
      this.ws = ws;
      ws.onopen = () => { this.startPinging(); resolve(); };
      ws.onerror = () => reject(new Error('could not reach the race server'));
      ws.onclose = () => { this.stopPinging(); this.emit('closed'); };
      ws.onmessage = (event) => this.receive(event.data);
    });
  }

  on(type, fn) { if (!this.handlers.has(type)) this.handlers.set(type, new Set()); this.handlers.get(type).add(fn); return () => this.handlers.get(type).delete(fn); }
  emit(type, message) { for (const fn of this.handlers.get(type) || []) fn(message); }

  send(message) { if (this.connected) this.ws.send(JSON.stringify({ v: PROTOCOL_VERSION, ...message })); }

  receive(data) {
    let message;
    try { message = JSON.parse(data); } catch (e) { return; }
    if (message.t === 'pong') {
      const sent = this.pings.get(message.c);
      this.pings.delete(message.c);
      if (sent !== undefined) this.clock.addSample(sent, this.now(), message.s);
      return;
    }
    this.emit(message.t, message);
  }

  /** The server's clock now, ms. */
  serverNow() { return this.clock.serverNow(this.now()); }

  startPinging() {
    const ping = () => { const c = ++this.pingId; this.pings.set(c, this.now()); this.send({ t: 'ping', c }); };
    for (let i = 0; i < PING_COUNT; i++) setTimeout(ping, i * PING_GAP_MS);
    this.pingTimer = setInterval(ping, PING_EVERY_MS);
  }

  stopPinging() { clearInterval(this.pingTimer); }

  close() { this.stopPinging(); this.ws?.close(); }
}
