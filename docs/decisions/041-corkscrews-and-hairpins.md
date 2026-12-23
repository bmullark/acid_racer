# 041. Corkscrews (straight and turning); the shipped tracks get hairpins

## Context

The shipped tracks had sharp 90s where the bass comes in and in zig-zags, but always one at a time and alternating, so the road never doubled back: no 180s, though the builder makes one from two Sharp corners the same way. Calm and flowing stretches had no sharp corners at all. Loops were the only inversion.

The track model kept the road's sideways axis level. Bank is a slope (`y + x * bank`), so the road could never roll past vertical. A loop gets round that by storing the road's normal in the plane of travel (`nF`, `nY`), but that only pitches the road. It cannot roll it.

## Decision

* **Corkscrew / Corkscrew (L)** (`corkR`, `corkL`) is a barrel roll that carries straight on. The centre line runs round a helix of `CORK_RADIUS` (11) about a straight axis, and the road rolls one full turn so its surface always faces the axis (`markRoll` in `loop.js`).
  * Each sample keeps the roll as its sine and cosine (`rollS`, `rollC`), so it interpolates cleanly through upside down; an angle would jump at +-PI.
  * The surface height is `y + x * (bank + rollS)`, and the sideways reach in `worldPos` and the road mesh is `x * rollC`. Off a corkscrew these are 0 and 1, so nothing else changes.
  * It is flagged `loop` too, so a ship is glued on, held at 97% speed and can't hop, and pillars and rhythm pickups keep out, exactly as in a loop.
  * `dhdx` leaves the roll out, so gravity never slides a glued ship off the side.
  * The ship's attitude is the roll itself (`atan2(rollS, rollC)`). The camera's up is the rolled normal, and its own lean is switched off there.
  * 100 units long: the helix's sideways swing stretches the real path about 20% beyond `s`, which reads as speed.
* **Turning Cork L / R** (`corkTurnL`, `corkTurnR`) is a loop with `turn: +-90°`. The circle's plane swings round as it climbs, so you come out upright, 90 degrees off. `integrateCentreLine` already turns the heading on every step, loop or not, and the sideways axis stays level, so the ribbon never folds.
  * It drifts `TURN_CORK_DRIFT` (60) toward its turn. With no drift the exit runs straight across the entry road. Drifting the other way also clears it, but then the exit passes under the inverted part. 60 keeps every part of the piece about as far from the road either side as a plain loop (~23 units).
  * No bank and no corner wall: both are measured in world height, so upside down they would point into the sky.
  * A turn's sideways push is multiplied by the normal's up part (`S.nY`), so it pushes the right way at the top.
* The generator (`generateFromEvents.mjs`) cycles inversions in percussion drops: loop, corkscrew, turning corkscrew. The turning one is used only if its 90 keeps the heading inside the limit; when a 10-beat corkscrew won't fit before the next landmark, a loop goes in instead. The generator also lays more sharp corners: a sharp S-bend in bass drops, a corner after a straight in calm and overtake stretches, and square corners round a booster in percussion drops.
* **Hairpins** (180s): two sharps the same way with a straight between. They come in hat-led drops, percussion drops and arpeggio breakdowns, alone or as a **switchback** (a hairpin there and back, like a mountain pass).
  * A straight between, not a short: the legs pass 92 apart, not 70. With a short, a 45 jog just before the hairpin left the return leg 47 from the road (the road with its walls is ~45), and no seed of Oro Mo Bhadin's 60 was clear.
  * A lone hairpin must end inside the usual 90 degree heading limit (so it swings the road across, -90 to +90), and the heading may reach 180 only part-way through a sequence. A hairpin that ended at 135 sent the circuit back over itself.
  * At most one every `HAIRPIN_COOLDOWN` (48) beats: each one folds the road back, and too many make a long track wander onto itself.

## Consequences

* All seven shipped tracks were regenerated. The old generator reproduced the committed layouts exactly, so no hand edits were lost. Each has 4 to 20 hairpins.
  * Mumbro Top (1 of each), Yu Ming Lush (5 corkscrews, 5 turning) and Drowsie Maggie (1 corkscrew) have corkscrews: their percussion drops earn more than one inversion. Oro Mo Bhadin keeps its one loop.
  * The new patterns shift the generator's random picks, so every layout changed, not only where hairpins went in.
* Admin-edited default tracks on the server are not touched. They keep their own layout until an admin reverts them.
* Pickups and hazards on a corkscrew would be placed with the level-road maths. None are put there (no item pools or rhythm spawns use loops).
