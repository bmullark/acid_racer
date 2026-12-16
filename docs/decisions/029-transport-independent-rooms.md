# 029. Room rules are pure; the WebSocket server is a thin adapter

**Status:** Accepted

## Context

The race server will move from a Node process to Cloudflare Durable Objects; the rules shouldn't care.

## Decision

`Room` knows nothing about sockets: it is given `send(playerId, message)` and the current time, and exposes `join`, `leave`, `setReady`, `setCourse`, `start`, `state`, `fire`, `finish`, `tick`, `rematch`. `server/wsServer.mjs` (using the `ws` package) turns connections into method calls and runs a 20 Hz timer for phases and snapshots. The protocol is documented once in `src/net/protocol.js`, which both ends import. A Durable Object adapter would be another file of the same size.

## Consequences

* The room is unit-tested with a fake `send` and a fake clock; a separate test runs the real server with two real WebSocket clients.
* `ws` is a runtime dependency of the server only.
* One process holds all rooms in memory: restarting it ends every race.

## Alternatives considered

Putting rules in the socket handlers (untestable without sockets); socket.io (heavier, its own protocol).
