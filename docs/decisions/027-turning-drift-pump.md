# 027. The craft's nose follows its motion; drift charges a boost; a pump track rewards timing

**Status:** Accepted

## Context

"The physics directions feel a little off, the vehicle should rotate its axis while turning, it could feel a bit drifty around corners, CTR-style drift boost. A pump track feel for gaining speed could be interesting." The ship used to point straight down the track however it was steering and sliding.

## Decision

**Heading** is the track's direction plus a smoothed *slip* angle from lateral speed, steering and drift; the craft also leans with steering. **Drift** (`sim/drift.js`) is a state on the ship: with Shift or Z held, steering and speed above 70% of cruise, grip drops, a steady push carries the slide, charge builds through three tiers (faster when steering deeper into the slide), and releasing gives a tier-scaled boost; crashes cancel it. **Pump** (`sim/pump.js`) adds a piece whose surface is whoops two beats long with the crest on the beat; Space on that surface pumps instead of hopping: a boost that grows with a streak when pressed within a window of the crest, a scrub when not.

## Consequences

* The lateral physics stay in track space; the drift is a change to grip, steering and push rather than a new model.
* Drift and pump rewards scale with racer stats (`drift`, `pump`).
* Pump crests are on the bar's beats, so timing a pump is tapping along; the pump piece is 6 beats and appended last in the piece table.
* Rivals don't drift or pump, which is part of what rubber-banding covers for.
* The numbers were tuned by feel and checked in a browser, not by long play.

## Alternatives considered

A full vehicle dynamics model with slip angles per tyre (a different game); a boost-only drift with no change to the slide (does not feel like a drift); passive speed gain from the bumps alone (the existing slope physics nets to zero, so it needs a rule).
