# 026. A challenge link carries a track and a time to beat; live rooms wait for a server

**Status:** Accepted (live racing not built)

## Context

"A mechanism to create a race and send a link to a friend to join." Real-time racing needs a server (Durable Objects or similar) that does not exist yet.

## Decision

A challenge link (`#join=<code>`, `share/challenge.js`) carries the track (a library song id, or a builder track as a share code), the host's name, racer and finishing time. It opens on the menu as a banner; accepting loads the track (and its song if the library has it), then the racer screen; the results card compares times. It reuses the share codec for builder tracks and never contains audio. Names are cleaned on decode.

## Consequences

* Works today with no backend, on any static host.
* The friend races the same track on their own, against the AI field, trying to beat the time. They do not see each other.
* The live version (rooms, clock sync, interpolated ships) is the planned stage 4 in `docs/architecture/online.md`; the challenge link is the same entry point it will use.
* Times are self-reported and unverified until replays exist.

## Alternatives considered

Building a WebSocket room now (needs hosting and a session model); asking the friend to be online at the same time (the opposite of a link you can send).
