# 048: Real holes, smashing through, swooping into loops, and three pills

Status: accepted. Refines [047](047-surf-flow.md) and [013](013-portal-warp.md); changes the orbs of [025](025-element-orbs.md).

## Context

Playing 047 turned up what still felt wrong: the hole behind a fence was a black rectangle, a boosting craft was stopped dead by a fence or a box, a craft that jumped over the start of a loop was snapped onto its road in one frame, and the pickups were a jumble of shapes (discs, ringed planets, arcade ghosts).

## Decision

* **The hole is cut out of the road.** `sim/fence.js` adds a gap to `track.gaps`, and `World.cutGap` rebuilds the one or two road pieces it is in. The fence stands on the nearest road sample, at most a unit (about 0.03 s) from its beat, so the hole starts and ends on the road's own rows.
* **The hole forgives.** At racing speed you dip and carry on, even after crashing into the fence; only a craft at a crawl falls in (`GAP_FALL`). A second punishment straight after the first would be no fun. It is the player's alone, like the fence.
* **Boost smashes.** With more than `SMASH_BOOST` (a quarter) on the boost bar, or on a pill, fences and gauntlet blocks break and you keep your speed. It goes for rivals too.
* **Flying into a loop is a swoop** (`sim/loopEntry.js`). The height above the road closes along a cubic that starts with the height and climb the craft came in with, within the first quarter of the piece. Flying *over* was the alternative. A loop comes back to where it began, so passing over it would skip 80 units of track and put the race out of step with its song.
* **Orbs are one shape in five colours**, at one height. Taps, hats and bass orbs share one swinging curve instead of having lanes of their own.
* **Pills look like pills**, with a pressed imprint, and differ in strength: cherry, then mitsi, then ghost (`WARPS`). A weaker one taken during a stronger one renews it.

## Consequences

* The `ghost` and `tablet` item ids stay (share codes); `cherry` is appended.
* Rivals are nearly always boosting a little, so they rarely crash into gauntlet blocks now. Their lap times moved by 2% at most.
