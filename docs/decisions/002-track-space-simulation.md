# 002. Ships live in track space (s, x, y)

**Status:** Accepted

## Context

Racing on arbitrary 3D geometry needs collision against curved, banked, walled surfaces. A general physics engine is heavy and floaty in the wrong way; a hand-rolled world-space solver is hard to keep stable.

## Decision

A ship's state is `s` (distance along the centre line), `x` (lateral offset) and `y` (world height). The `Track` samples its centre line every `STEP = 2` units into arrays (position, yaw, curvature, bank, per-side wall height, flags) and answers "what is the surface at (s, x)?". Steering, walls, jumps and pickups are arithmetic on those three numbers. The renderer converts to world space once per frame with `Track.worldPos`.

## Consequences

* Stable, cheap, deterministic physics that is easy to read and test.
* A track must be describable as a centre line plus a cross-section; anything that breaks that needs a special case. Loops are the first: they added a per-sample road normal and a ride-the-rail mode ([009](009-loops-via-road-normal.md)).
* Ship-ship collisions are simple s/x proximity, not geometry.

## Alternatives considered

A rigid-body engine (Rapier/cannon): rejected for weight, tuning pain and non-determinism.
