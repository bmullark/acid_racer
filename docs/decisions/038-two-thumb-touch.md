# 038: Two-thumb touch controls; the throttle is held for you

Status: accepted

## Context

The first touch layout steered by touching the left or right half of the whole screen, with GAS and BRAKE stacked over four 92 px action buttons on the right. Two thumbs could not race with it. The right thumb was needed to steer right and also to hop, drift and hold the gas, and the buttons covered a large part of the road.

## Decision

* **The left thumb only steers.** A floating analog stick goes wherever the thumb lands on the left half (`ui/touchStick.js`). Sideways steers by degrees (`PlayerInput.setAnalogSteer`, after a 12% dead zone), and a firm pull down brakes. The base follows a thumb that slides past the rim.
* **The right thumb only does actions.** DRIFT, HOP, ORB and REAR sit in a small arc in the corner. They are see-through and sized from the screen height.
* **The throttle is held for you on touch** (`PlayerInput.autoThrottle`). The AI always throttles and songs are laid out at race pace ([034](034-race-pace.md)), so holding the gas is the normal state, not a choice. A GAS button would tie up the right thumb for the whole race. Braking takes it off.
* The HUD on touch shrinks to the top strip and a slim speed/drift/boost bar between the thumbs.

## Consequences

* A touch player can no longer cruise without the throttle except by braking. Nobody wants that in a race.
* The sim receives fractional `steer` values from a human for the first time. It already accepted -1..1 (the AI uses them), so no sim change was needed.
* Holding DRIFT and tapping HOP together still needs two fingers on the right.
