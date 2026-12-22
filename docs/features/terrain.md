# Terrain: steeps, sweeps, loops and corkscrews

Four families of piece that make a circuit feel less like a flat ribbon.

| Piece | Length | What it does |
|---|---|---|
| Steep Up / Down | 60 (6 beats) | Climbs or drops 30 units. Peak slope ~0.75 (a Hill is ~0.45). Uphill bleeds speed, downhill gives it back; a steep drop followed by a flat will launch you a little |
| Sweep Left / Right | 120 (12 beats) | A 90 degree bend over twice the distance of a Left/Right 90, banked up to `BANK_MAX` (0.45 rad) with the outside bobsleigh wall and wall pads. Wall-riding earns the usual boost |
| Loop / Loop (L) | 80 (8 beats) | A vertical circle ~25 units high. The ship is glued to the road and held at 97% of cruise speed, so nobody falls off; the camera rolls with the road. The loop drifts 26 units to the right (L: left), so the next piece starts beside where the loop began |
| Corkscrew / Corkscrew (L) | 100 (10 beats) | A barrel roll: the road runs round a helix of radius 11 (`CORK_RADIUS`) about a straight axis and rolls a full turn, right side up first (L: left), so its surface always faces the axis. You go over the top, 22 units up, and land back on the same line, heading the same way. Glued and held at 97% like a loop |
| Turning Cork L / R | 80 (8 beats) | A loop that turns 90 degrees as it goes over, so you come out upright and heading left (R: right). It drifts 60 units toward its turn (`TURN_CORK_DRIFT`), so the exit tucks in beside the entry instead of crossing it. No bank and no corner wall: both would point the wrong way upside down. Rides like a loop (glued, 97% speed); the sideways push of the turn flips with the road at the top |

## Building with them

* Every length is a whole number of beats, so they drop onto a song like any other piece.
* A loop shifts the track sideways; steer the following pieces back (or enjoy the offset). Loops and long sweeps need room: the self-crossing check in `layouts.test.mjs` is worth keeping green for hand-built layouts.
* Put a loop right after a long straight or booster so there's speed to enjoy it, and don't put a jump straight after one (the jump needs its run-up).
* A turning corkscrew counts as a 90 when you are keeping the circuit from spiralling: follow it with a turn the other way.
* Hop is disabled inside a loop (and a corkscrew); tricks need air, so a loop is not a trick opportunity.

## How it works

See [Simulation: Loops](../architecture/simulation.md#loops-loopjs) for the maths and the per-sample normal that makes a loop fit the `(s, x, y)` model. A turning corkscrew is the same loop with curvature: the centre line already turns its heading while it circles, and the road's sideways axis stays level. A corkscrew rolls that sideways axis instead: each sample keeps the roll as `rollS` / `rollC`, the surface height gains `x * rollS`, its sideways reach shrinks by `rollC`, and the ship is glued on as in a loop ([decision 041](../decisions/041-corkscrews-and-hairpins.md)).

## In the John B Keane track

The hand-built layout uses all three: a steep climb and drop closing drop 1a, a long sweep in drop 2b, and a loop right after the jump in the final drop (`tools/layouts/john-b-keane.mjs`; `song.json`'s `layout` is regenerated from it).
