# 008. Gameplay drives the music through one smoothed mix object

**Status:** Accepted

## Context

Racing should change the sound: air time muffles it, boosts thin it, crashes dive it, wall rides sweep a resonant filter, rivals bring Doppler engines and tension, zones apply effects.

## Decision

`AudioEngine` is a facade over `buildGraph` (the node graph), `ReactiveMix` (smoothed parameters fed by a per-frame audio state from `race/audioState.js`), and `SoundEffects` (one-shots that also nudge the mix). Gameplay code never writes an `AudioParam` directly. Music zones (`tunnel`, `echo`, `worm`, `hype`) are per-piece treatments; `zoneT` is progress through a contiguous run of the same zone.

## Consequences

* Parameter changes never click or zipper.
* Verified by reading parameter values in headless Chrome, not by listening. A human ear pass is outstanding.
* A portal warp reports zone `worm` for its duration so it sounds like a wormhole ([013](013-portal-warp.md)).

## Alternatives considered

Triggering clips per event (doesn't compose with a single song); a game-audio middleware.
