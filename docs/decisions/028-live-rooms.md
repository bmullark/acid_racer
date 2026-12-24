# 028. Live rooms: each client simulates its own ship, the room relays and keeps the clock

**Status:** Accepted

## Context

Beating a friend's time is good. Beating the friend is better. That means racing at the same moment, with the music in step for everyone.

## Decision

A `Room` (`server/room.js`) has a lobby, a countdown and a race. **Each client simulates only its own ship** and sends its state about 20 times a second; the room clamps it, rate-limits it, ignores teleports and relays it in snapshots. Others are drawn **100 ms in the past**, interpolated (`SnapshotBuffer`), with a short extrapolation. The room fixes a **start instant on the server clock**; clients estimate the server clock from ping round trips (`ClockSync`) and count down to it, starting the song on GO. **Weapons** are victim-authoritative: the shot is relayed with the shooter's position and each machine slows its *own* ship if in reach. Finish times are reported by clients and sanity-checked (nothing faster than 15 s); the room ranks finishers by time and stragglers by progress after 30 s. Everyone loads the track before the host may start. Pints, orbs and the rhythm layer stay per-player.

## Consequences

* No input lag and almost no server work; the server never simulates.
* A cheater can lie about their own position or time within the sanity checks; replay verification (stage 3) is the planned answer.
* Ships don't collide online (it would need rollback or authority).
* The shared start is accurate to the clock-sync error (a few ms on a LAN, tens over the internet).
* No AI online; two or more humans only.

## Alternatives considered

Server-authoritative simulation (input lag or prediction and reconciliation, much more code); lockstep (one slow player stalls everyone, and Web Audio timing makes it fragile); WebRTC peer to peer (NAT traversal and still needs signalling).
