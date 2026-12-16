# 010. The wormhole is a closed light tube plus a cockpit camera, with a filter sweep

**Status:** Accepted

## Context

"Closed-roof tunnels with a wormhole light effect and a driver POV" in the final drop, before the track opens into a jump finish.

## Decision

Zone `worm` builds a shader-material roof over each contiguous run (ring, spoke and streak pattern driven by `uTime`/`uBeat`/`uAlpha`). The builder ghosts it at 22% alpha so you can see the track inside; the race draws it solid. `CameraRig` blends to a cockpit view; the audio sweeps a low-pass from 380 Hz to 7 kHz across the run. The same shader is reused for the portal warp ([013](013-portal-warp.md)).

## Consequences

* One shader and one material serve the track tubes; the warp uses its own instance so its opacity is independent.
* The John B Keane wormhole sits at beats 640-680, followed by the jump finish.

## Alternatives considered

A post-process warp over the whole screen (loses the "inside a tube" feel).
