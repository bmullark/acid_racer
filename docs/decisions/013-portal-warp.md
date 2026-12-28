# 013. Portals are a small, aimed pickup that starts an invincible warp burst

**Status:** Accepted (supersedes the first design). The look and the strengths are superseded by [048](048-real-gaps-smashing-pills.md).

## Context

"A blue ghost or Mitsubishi-shaped tablet; when the car hits it, it enters the wormhole." Then: not full width, make the racer aim; and instead of teleporting, a visual effect with a speed boost like the mask in Crash Team Racing.

## Decision

**First design (superseded):** a centred portal that teleported the ship to the next wormhole entrance (`warpTo`). It skipped track and pints, and it was full-width in effect. **Current:** a portal (blue ghost or a pill with three red diamonds, generic shapes rather than a company logo) sits in one of six off-centre lanes chosen by piece index, with a 1.7-unit pickup window. Hitting it starts `Ship.warp`: 2.5 s of full boost, +55% speed, invincibility and shaking off any slow. The wormhole shader is wrapped around the camera (`WarpTunnel`), the FOV widens, the camera rumbles and the music takes the wormhole treatment.

## Consequences

* Nothing is skipped, so pints and the song position stay meaningful.
* Rivals can trigger portals and get the same burst.
* The removed `Track.linkPortals` and `warpTo` had tests; they were replaced by warp tests.

## Alternatives considered

Teleport (rejected by the author); a shortcut route (needs branching tracks).
