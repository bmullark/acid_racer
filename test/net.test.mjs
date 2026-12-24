import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ClockSync } from '../src/net/clockSync.js';
import { SnapshotBuffer, INTERP_DELAY_MS } from '../src/net/snapshotBuffer.js';
import { raceServerUrl, roomCodeFromHash, roomLink } from '../src/net/serverUrl.js';
import { cleanPlayerName } from '../src/net/protocol.js';

// ---------------------------------------------------------------- clock sync
test('the clock offset is recovered from ping round trips, trusting the quickest', () => {
  const clock = new ClockSync();
  const TRUE_OFFSET = 4000;                                  // the server is 4 s ahead of this client
  assert.equal(clock.ready, false);
  for (const [sent, rtt] of [[1000, 400], [1200, 40], [1400, 60], [1600, 500], [1800, 45]]) {
    const received = sent + rtt;
    clock.addSample(sent, received, sent + rtt / 2 + TRUE_OFFSET);       // the server stamped the reply half way
  }
  assert.ok(clock.ready);
  assert.ok(Math.abs(clock.offset - TRUE_OFFSET) < 1, `offset ${clock.offset}`);
  assert.ok(clock.rtt < 60);
  assert.equal(clock.serverNow(10000), 10000 + clock.offset);
});

test('a lopsided round trip skews the estimate by at most half the asymmetry', () => {
  const clock = new ClockSync();
  // outbound 10 ms, return 50 ms: the server stamps at sent+10
  for (let i = 0; i < 5; i++) clock.addSample(i * 100, i * 100 + 60, i * 100 + 10 + 4000);
  assert.ok(Math.abs(clock.offset - 4000) <= 20 + 1e-6);
  clock.addSample(500, 400, 0);                              // a negative round trip is nonsense and ignored
  assert.equal(clock.samples.length, 5);
});

// ---------------------------------------------------------------- snapshots
const st = (s, x, extra = {}) => ({ s, x, y: 1, vs: 20, vx: 0, vy: 0, pitch: 0, heading: 0, roll: 0, spin: 0, boost: 0, drift: 0, ...extra });

test('a remote ship is interpolated between two states', () => {
  const b = new SnapshotBuffer();
  b.push(1000, st(100, -2)); b.push(1100, st(120, 2, { drift: 1 }));
  const mid = b.sample(1050);
  assert.equal(mid.s, 110);
  assert.equal(mid.x, 0);
  assert.equal(b.sample(1020).drift, 0);
  assert.equal(b.sample(1080).drift, 1);
});

test('before the oldest state it holds still; past the newest it extrapolates briefly, then stops', () => {
  const b = new SnapshotBuffer();
  assert.equal(b.sample(1000), null);
  b.push(1000, st(100, 0)); b.push(1100, st(120, 0));
  assert.equal(b.sample(500).s, 100);
  assert.ok(Math.abs(b.sample(1200).s - (120 + 20 * 0.1)) < 1e-9, 'tempo 1: 20 units/s for 0.1 s');
  assert.ok(Math.abs(b.sample(1200, 1.1).s - (120 + 20 * 1.1 * 0.1)) < 1e-9, 'faster tempo, faster extrapolation');
  assert.equal(b.sample(9000).s, b.sample(1100 + 250).s, 'capped at 250 ms');
});

test('out-of-order and duplicate snapshots are dropped, and the buffer is bounded', () => {
  const b = new SnapshotBuffer();
  b.push(1000, st(1, 0)); b.push(1100, st(2, 0)); b.push(1050, st(99, 0)); b.push(1100, st(98, 0));
  assert.deepEqual(b.states.map((x) => x.s), [1, 2]);
  for (let i = 0; i < 100; i++) b.push(2000 + i * 50, st(i, 0));
  assert.ok(b.states.length <= 30);
  assert.equal(INTERP_DELAY_MS, 100);
});

// ---------------------------------------------------------------- urls
test('the server URL comes from ?server=, else the page host on 8787, and rejects junk', () => {
  const loc = (search, protocol = 'http:', hostname = 'localhost') => ({ search, protocol, hostname });
  assert.equal(raceServerUrl(loc(''), {}), 'ws://localhost:8787/ws');
  assert.equal(raceServerUrl(loc('', 'https:', 'play.example.com'), {}), 'wss://play.example.com/ws');
  assert.equal(raceServerUrl(loc('?server=ws://10.0.0.5:8787/ws'), {}), 'ws://10.0.0.5:8787/ws');
  assert.equal(raceServerUrl(loc('?server=javascript:alert(1)'), {}), 'ws://localhost:8787/ws');
  assert.equal(raceServerUrl(loc('?server=ws://10.0.0.5:8787/ws', 'http:', '192.168.1.20'), {}), 'ws://10.0.0.5:8787/ws');
  for (const host of ['acidracer.ie', '10.evil.com', 'localhost.evil.com', '127.0.0.1.evil.com']) {
    assert.equal(raceServerUrl(loc('?server=wss://evil.example/ws', 'https:', host), {}), `wss://${host}/ws`, 'a published page ignores it: the session token goes to this server');
  }
  assert.equal(raceServerUrl(loc(''), { VITE_RACE_SERVER: 'wss://races.example.com/ws' }), 'wss://races.example.com/ws');
});

test('room codes are read from the hash and made into links', () => {
  assert.equal(roomCodeFromHash('#room=k7m2q'), 'K7M2Q');
  assert.equal(roomCodeFromHash('#join=abc'), null);
  assert.equal(roomLink({ origin: 'https://x.io', hostname: 'x.io', pathname: '/', search: '' }, 'K7M2Q'), 'https://x.io/#room=K7M2Q');
  assert.equal(roomLink({ origin: 'http://h', hostname: 'localhost', pathname: '/', search: '?server=ws://h:1/ws' }, 'AB2CD'), 'http://h/?server=ws%3A%2F%2Fh%3A1%2Fws#room=AB2CD');
  assert.equal(cleanPlayerName('  <b>Robin</b>  '), 'bRobinb');
});
