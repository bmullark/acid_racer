# Weapons

Pints aren't only a boost: each one adds a **charge**. When you hold enough (3 by default) press **F** to fire the track's weapon. The HUD shows ●●○ pips and the weapon's name; it lights up when you're ready.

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

Every orb you collect (hats, taps, notes, bass and trail orbs; not wall pads or pints) is a round, up to 9. Press **E** (the **ORB** button on touch) with 3 to fire a **bolt** ahead of you. It flies faster than any ship, follows your lane, and slows the first racer it reaches (to half speed for 2 s) with a small skid; it fizzles out after 180 units. The ORBS box in the HUD shows ●●○ and goes green when a shot is ready. It is the same on every track (the track's own weapon, the pint exhaust by default, still needs 3 pints and **F**).

Online it is relayed as a `fire` with weapon `bolt` (`SHOT_IDS` in `src/sim/weapons.js`); each receiver launches the bolt from the shooter's position and only a bolt that reaches *them* slows them. Rules: `src/sim/weaponSystem.js` (`fireBolt`, `launchBolt`, `updateBolts`); constants `BOLT_*` in `src/sim/constants.js`.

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
