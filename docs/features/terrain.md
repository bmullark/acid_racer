# Terrain: steeps, sweeps and loops

Three families of piece that make a circuit feel less like a flat ribbon.

| Piece | Length | What it does |
|---|---|---|
| Steep Up / Down | 60 (6 beats) | Climbs or drops 30 units. Peak slope ~0.75 (a Hill is ~0.45). Uphill bleeds speed, downhill gives it back; a steep drop followed by a flat will launch you a little |
| Sweep Left / Right | 120 (12 beats) | A 90 degree bend over twice the distance of a Left/Right 90, banked up to `BANK_MAX` (0.45 rad) with the outside bobsleigh wall and wall pads. Wall-riding earns the usual boost |
| Loop / Loop (L) | 80 (8 beats) | A vertical circle ~25 units high. The ship is glued to the road and held at 97% of cruise speed, so nobody falls off; the camera rolls with the road. The loop drifts 26 units to the right (L: left), so the next piece starts beside where the loop began |

## Building with them

* Every length is a whole number of beats, so they drop onto a song like any other piece.
* A loop shifts the track sideways; steer the following pieces back (or enjoy the offset). Loops and long sweeps need room: the self-crossing check in `layouts.test.mjs` is worth keeping green for hand-built layouts.
* Put a loop right after a long straight or booster so there's speed to enjoy it, and don't put a jump straight after one (the jump needs its run-up).
* Hop is disabled inside a loop; tricks need air, so a loop is not a trick opportunity.

## How it works

See [Simulation: Loops](../architecture/simulation.md#loops-loopjs) for the maths and the per-sample normal that makes a loop fit the `(s, x, y)` model.

## In the John B Keane track

The hand-built layout uses all three: a steep climb and drop closing drop 1a, a long sweep in drop 2b, and a loop right after the jump in the final drop (`tools/layouts/john-b-keane.mjs`; `song.json`'s `layout` is regenerated from it).
