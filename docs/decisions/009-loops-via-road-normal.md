# 009. Loops: a per-sample road normal and a drift, not a new coordinate system

**Status:** Accepted

## Context

Steeper sections and a loop were requested. The track model is a centre line with a height; a loop turns the road upside down and the centre line comes back to where it started.

## Decision

A loop piece is a vertical circle (80 units, ~25 high) in the plane of travel that also **drifts 26 units sideways**, so the exit clears the entry (a plain circle returns to its start point). Each sample stores the road's normal as `(nF, nY)`; `loopAngle` recovers the angle. Inside a loop the ship is glued to the road (`rideLoop`: no gravity, no hop, speed floor `LOOP_MIN_SPEED`) so it cannot fall off, pitch follows the loop angle, `worldPos` leans the ship by `HOVER * nF`, rails stand along the normal, and the camera rolls with the road. Steep pieces and long sweeps are ordinary pieces with larger `rise`, `bankGain` and length.

## Consequences

* The `(s, x, y)` model survives; loops are a contained special case.
* The loop is deliberately forgiving (no failing it): it is a spectacle, not a skill gate.
* A loop shifts the rest of the track sideways by 26 units; layouts must account for it.
* The first drift idea (an extended cycloid so the circle never closes) was dropped: with the path always moving forward, the road would be upside down on a path that is only a bump.

## Alternatives considered

A free 3D centre line with a full frame (Frenet) everywhere (rewrites the whole model); no loop.
