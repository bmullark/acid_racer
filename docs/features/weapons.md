# Weapons

A pint in this game is never wasted. As well as the boost, each one adds a **charge**. When you hold enough (3 by default) press **F + Down** (Down first or F first, either works; **REAR** on touch) to fire the track's rear weapon. The HUD shows ●●○ pips and the weapon's name; it lights up when you're ready.

| Weapon | Effect | Default |
|---|---|---|
| PINT EXHAUST | A belch of **black smoke** out of the back: slows every ship behind you, within 64 units and a widening cone | 45% speed for 2.6 s |
| OIL SLICK | Drops a slick on the track; the first ship over it (not you, for 0.8 s) skids and slows. Lasts 25 s | 35% speed for 2.8 s |
| SHOCKWAVE | A ring of force: slows everything within 36 units, ahead or behind | 55% speed for 2.0 s |

## What it looks like

* The shooter's tail belches a black cloud (`gfx/smoke.js`: a pool of soft camera-facing puffs that swell, slow down and fade) and keeps puffing for 0.8 s.
* Anyone **hit** gets a black smoky overlay on their screen (`#smoke-overlay`, strongest while the slow is fresh, fading out with it) and a trail of black puffs; other racers see that smoke coming off the victim.
* A slowed ship of any kind trails smoke for as long as the slow lasts.

## The orb shot

Every orb you collect (hats, taps, notes, bass and trail orbs; not wall pads or pints) is **one shot**, and you carry up to **5**. **Tap F** (the **ORB** button on touch) to fire a **bolt**. The shot goes off when you let go of F, so that pressing Down while F is still held can turn it into the rear weapon instead.

* It flies **straight**, the way your nose points, faster than any ship. It does not follow the road: on a bend the road turns away under it and it ends in the wall. Aim down the straights, or lead a corner.
* It **smashes the first obstacle** it touches (cones, hurdles, gauntlet blocks), which stays gone for the rest of the race. The shot is spent.
* A racer it reaches is **jolted** (a skid and 80% speed for half a second). The **third hit** on the same racer **stalls** them: they keep a fifth of their speed and crawl for 1.4 s, and their count starts again.
* It sounds like a laser (`sfx.laser`, quieter for other racers' shots); contact with an obstacle or a racer plays the crash sound when it is your shot or you are the one hit.
* Shots are 0.35 s apart; a bolt fizzles out after 180 units. The ORBS box shows ●●●○○ and goes green while you hold one.

Online it is relayed as a `fire` with weapon `bolt` (`SHOT_IDS` in `src/sim/weapons.js`) and the shooter's heading `h`; each receiver launches the bolt from the shooter's position and heading, and only a bolt that reaches *them* strikes them, so each player counts the hits on their own ship. Rules: `src/sim/orbShot.js` (flight, obstacles, hits and the stall) used by `src/sim/weaponSystem.js` (`fireBolt`, `launchBolt`, `updateBolts`); constants `BOLT_*` and `MAX_ORBS` in `src/sim/constants.js`. See [decision 036](../decisions/036-straight-orb-shots.md).

## Customising

The builder's **WORLD & WEAPON** panel picks the weapon and the cost (1-6 pints) for each race, stored in the project. Make a quick race that fires every pint, or a long one where the exhaust is a prize.

To change what a weapon does, edit its entry in `src/sim/weapons.js`: `effect`, `cost`, `range` / `radius`, `slow`, `seconds`, `color`. To add a new *kind* of effect:

1. Add the `effect` branch in `WeaponSystem.fire` (and `reaches` if it picks victims by position).
2. Add a particle effect to `race/effects.js` and a case in `race/weaponEvents.js`.
3. Add a test in `test/gameplay.test.mjs`.

## How it works

* `Ship.charge` goes up by one per pint (`shipInteractions.js`).
* `WeaponSystem` (`src/sim/weaponSystem.js`) is pure simulation: `canFire`, `fire`, `update`. Victims are slowed with `Ship.applySlow(mul, seconds)`, which eases back to full speed.
* `race/weaponEvents.js` turns a shot into sound, particles and a HUD message; `gfx/hazardMeshes.js` draws slicks.
* Only the player collects pints today, so only the player can fire; the data model (per-ship `charge`, `fireCool`, `slowMul`) already supports anyone firing, which is what online racing needs.
