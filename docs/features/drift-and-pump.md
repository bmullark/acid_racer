# Turning, drifting and the pump track

This is where the time is made up. Anyone can hold the throttle; the boost is in how you take the corners.

## The craft turns

The nose points where the craft is going, and a little further into the turn: heading is the track direction plus a **slip** angle (`Ship.slip`) that follows lateral speed and steering, and the craft rolls into it. The chase camera swings a little with the nose. On a straight the nose is along the road; steer right and it swings right; slide and it points well inside the corner.

## Drift (Crash Team Racing style)

Hold **Shift** (or **Z**, or **DRIFT** on a phone) while steering at speed (at least half of cruise) and the craft slides into the corner instead of gripping it:

* the lateral grip drops (damping 0.9 instead of 3), steering authority is 70%, and a steady push carries you the way you are turning;
* the nose points well inside the turn and the outside edge throws up a **spray**, like snow off a board: bigger the harder you slide and the higher the tier, and tinted with the tier's colour. **Drift across a boost pad** and it blows up into a rooster tail;
* the drift meter (next to the boost bar) fills toward **three tiers** (blue, orange, pink): 0.5, 1.3 and 2.2 charge-seconds. Steering **deeper into the slide charges faster** (1.5x); steering **out of it** stalls it (0.25x). Racers differ: Viper charges 1.3x, John B Keane 0.8x;
* **let go** and you get a boost for the tier you reached (0.5, 0.85, 1.2, scaled by the racer's boost stat). Let go too early and nothing happens. Slowing right down, or more than half a second in the air, ends the slide as if you had let go. A crash ends it with no boost.

It is meant to start whenever you ask for it:

* a light lean of the stick is enough (an eighth of full lock), and steering you let go of in the last quarter of a second still counts;
* hold the button through an S-bend and it follows you: steer hard out of the slide for 0.45 s and the first slide pays out and a new one starts the other way. A quicker tap only corrects your line;
* a drift held over a crest no longer turns into a spin when the road drops away.

Shift *pressed* in the air spins (tricks); Z and the touch button never do. Rivals don't drift.

Rules: `src/sim/drift.js`. Effects: `src/race/driftSpray.js` (how much, which way) over `src/gfx/spray.js` (the flecks), `SoundEffects.driftStart / driftTier`, `Hud.updateDrift`.

## The pump track

A **Pump Track** piece (`pump`, 6 beats) is a run of rolling whoops: three waves, two beats long each, **crest on the beat** (the first at the start of the piece), 2.2 units deep. The crests are marked with bright teal bands across the road.

On the whoops **Space is a pump**, not a hop. Press it as you cross a crest (within 16% of a wave either side, about a third of a second) and you push down into the trough:

* a **boost** of 0.32 for the first good pump, rising 0.08 for each one in the streak, up to a streak of 5 (0.64), scaled by the racer's pump stat (Gerry 1.35, Paddy 0.8);
* press at the wrong moment and you **scrub speed** (x0.96) and the streak resets; the streak also ends 1.6 s after leaving the whoops.

Pumping in time is tapping along with the song: the crests land on the bar's beats. Generated tracks put pump pieces in calm stretches and flowing drops, and you can place them in the builder.

Rules: `src/sim/pump.js`; surface: `Track` (`pumpSlope`, the `pump` flag array, `S.pump`).
