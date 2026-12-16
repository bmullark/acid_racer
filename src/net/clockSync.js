/**
 * Estimating the server's clock from ping round trips (NTP style). Each sample is
 * { sent, received } on the local clock and the server's clock reading in its reply; the sample with the
 * smallest round trip is the most trustworthy, so the offset is the average of the best few.
 * Pure: pass in the times.
 */
const KEEP = 12;
const BEST = 3;

export class ClockSync {
  constructor() { this.samples = []; }

  /** @param {number} sent local ms when the ping left  @param {number} received local ms when the pong arrived  @param {number} server the server's clock in the pong */
  addSample(sent, received, server) {
    const rtt = received - sent;
    if (rtt < 0) return;
    this.samples.push({ rtt, offset: server - (sent + rtt / 2) });
    if (this.samples.length > KEEP) this.samples.shift();
  }

  get ready() { return this.samples.length >= 3; }
  get best() { return [...this.samples].sort((a, b) => a.rtt - b.rtt).slice(0, BEST); }

  /** Server time minus local time, ms. */
  get offset() {
    const best = this.best;
    return best.length ? best.reduce((a, s) => a + s.offset, 0) / best.length : 0;
  }

  /** Round trip of the best samples, ms. */
  get rtt() {
    const best = this.best;
    return best.length ? best.reduce((a, s) => a + s.rtt, 0) / best.length : 0;
  }

  /** The server's clock at local time `localNow`. */
  serverNow(localNow) { return localNow + this.offset; }
}
