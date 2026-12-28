# 049: A drift starts whenever you ask for one

Status: accepted. Refines [027](027-turning-drift-pump.md) and [038](038-two-thumb-touch.md).

## Context

"Sometimes it feels like the drift doesn't trigger, particularly on mobile, but intermittently on web." There were several causes, and none of them told the player why:

* it needed 35% steering, which is 41% of the touch stick's travel;
* a slide kept its direction for as long as the button was held, so through an S-bend it fought the player and barely charged;
* the drift key is also the spin key. Held over a crest it spun the craft, which then landed crooked and crashed;
* a thumb steering hard on the stick also pulls down a little, which braked, and the drift lost its minimum speed;
* the first tier took about half a second to reach, so short drifts paid nothing.

## Decision

* Lower the bars (steering 12%, speed half of cruise, first tier 0.5) and remember steering for a quarter of a second, so the two presses can come in either order.
* Hard opposite steering for 0.45 s switches the slide over and pays out the first one. A shorter tap still only corrects the line.
* Shift spins only if it was *pressed* in the air, as Space already did. The touch button sends Z, which never spins, as HOP is the spin there.
* The stick brakes only when pulled more down than sideways.

## Consequences

* Tier boosts arrive a little sooner, so good drifting is worth slightly more. Rivals don't drift, so their times are unchanged.
* Shift held from the ground through a jump no longer spins: press it again in the air.
