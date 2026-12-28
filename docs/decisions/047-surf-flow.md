# 047: Tracks are for surfing the banks

Status: accepted. Replaces the cones and weaving hats of [025](025-element-orbs.md). The drawn-only ditch is superseded by [048](048-real-gaps-smashing-pills.md).

## Context

The best of the driving is drifting up and down a run of banks. Several things broke that flow: slalom cones, orbs scattered over several lanes at once, fences drawn as flat boxes that cut through the banks, and loops, where the craft looked fixed to the rails and lost its boost.

## Decision

* **Orbs draw the line.** A run of banks gets one curve of orbs (`sim/surfLine.js`), built from the pieces, so tracks people build themselves have them too and the share code doesn't change. The song's own orbs are too far apart (15 units a beat) to read as a curve inside a 40-unit corner. The rhythm layer keeps off the lines and is thinner elsewhere.
* **Not on every corner.** A line has a maximum length and a rest after it. On S-bends it peaks lower: a craft can't get from one high line to the other in 40 units.
* **The player's only**, like the rhythm orbs, so the AI's pace (which `RACE_PACE` is measured against) stays as it was.
* **Cones are gone**; gauntlet blocks stay, as a piece the builder chooses.
* **A fence stops where a bank starts**, so the wall is a way round it. Its ditch is only drawn: a real gap would have to be cut into a track already being raced, and would drop a racer who had just crashed through the fence.
* **Loops: no sideways forces but the driver's**, slow bleed of extra speed, boost pads built in. The craft's yaw and lean are kept apart from the road's frame (`slip`, `tilt`), as one set of angles can't say both. The camera sits closer in a loop, where it used to swing out through the road.
* **Portals and pints are placed by a tool** (`tools/lib/songItems.mjs`), after the road is generated, so the roads didn't change.

## Consequences

* A loop is quicker, and so are laps of the tracks with many (*is mingin'*: about 3%).
* The angles sent online are the road's in a loop, so other racers' craft don't show their yaw there.
* A default track an admin has edited on the server replaces the shipped layout, so it doesn't get the new portals and pints until it is reset or edited.
