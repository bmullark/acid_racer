# Turning, drifting and the pump track

This is where the time is made up. Anyone can hold the throttle; the boost is in how you take the corners.

## The craft turns

The nose points where the craft is going, and a little further into the turn: heading is the track direction plus a **slip** angle (`Ship.slip`) that follows lateral speed and steering, and the craft rolls into it. The chase camera swings a little with the nose. On a straight the nose is along the road; steer right and it swings right; slide and it points well inside the corner.

## Drift (Crash Team Racing style)

Hold **Shift** (or **Z**) while steering at speed (at least 70% of cruise) and the craft slides into the corner instead of gripping it:

* the lateral grip drops (damping 0.9 instead of 3), steering authority is 70%, and a steady push carries you the way you are turning;
* the nose points well inside the turn and you get sparks off the outside rear, coloured by tier;
* the drift meter (next to the boost bar) fills toward **three tiers** (blue, orange, pink): 0.7, 1.5 and 2.4 charge-seconds. Steering **deeper into the slide charges faster** (1.5x); steering **out of it** stalls it (0.25x). Racers differ: Viper charges 1.3x, John B Keane 0.8x;
* **let go** and you get a boost for the tier you reached (0.5, 0.85, 1.2, scaled by the racer's boost stat). Let go too early and nothing happens. A crash, a long airborne spell or slowing right down ends a drift with no boost.

In the air Shift still spins (tricks); on the ground it drifts. Rivals don't drift.

Rules: `src/sim/drift.js`. Effects: `RaceEffects.driftSparks`, `SoundEffects.driftStart / driftTier`, `Hud.updateDrift`.

## The pump track

A **Pump Track** piece (`pump`, 6 beats) is a run of rolling whoops: three waves, two beats long each, **crest on the beat** (the first at the start of the piece), 2.2 units deep. The crests are marked with bright teal bands across the road.

On the whoops **Space is a pump**, not a hop. Press it as you cross a crest (within 16% of a wave either side, about a third of a second) and you push down into the trough:

* a **boost** of 0.32 for the first good pump, rising 0.08 for each one in the streak, up to a streak of 5 (0.64), scaled by the racer's pump stat (Gerry 1.35, Paddy 0.8);
* press at the wrong moment and you **scrub speed** (x0.96) and the streak resets; the streak also ends 1.6 s after leaving the whoops.

Pumping in time is tapping along with the song: the crests land on the bar's beats. Generated tracks put pump pieces in calm stretches and flowing drops, and you can place them in the builder.

Rules: `src/sim/pump.js`; surface: `Track` (`pumpSlope`, the `pump` flag array, `S.pump`).
