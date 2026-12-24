# 016. Live multiplayer: client-authoritative own ship, interpolated others, replay-verified results

**Status:** Accepted. Rooms were built as described in [028](028-live-rooms.md), on a plain Node server; replays have not been

## Context

People should be able to race each other on a track one of them built.

## Decision

Rooms of up to 8 on WebSocket via Durable Objects. Each client simulates its own ship (no input lag) and sends its state about 20 times a second; others are drawn with snapshot interpolation about 100 ms behind. The room fixes a start time on the server clock; clients estimate clock offset and start the countdown and the audio together; the room's BPM wins. Ship-ship collisions are off at first. Weapons: the shooter sends `fire`, the server checks the charge, and each victim applies the slow to itself. Portals and pints are per player. Anti-cheat is sanity checks on progress plus **re-simulating a recorded input stream in Node** for the final time, which works because the sim is pure and fixed-step. Asynchronous ghost races (stage 3) come before live rooms.

## Consequences

* Determinism rules to protect now: no `Math.random` or wall-clock in `src/sim/`; no frame-rate dependence.
* Good enough for friends; not for prizes.
* Needs per-ship pint/weapon state to be serialisable (it already is).

## Alternatives considered

Lockstep (every input synchronised; fragile with browsers and audio); fully server-authoritative (input lag, cost).
