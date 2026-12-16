# 012. Weapons are data; pints charge them; the exhaust is black smoke

**Status:** Accepted

## Context

"When a racer collects 3 Guinness they can unleash an exhaust back at their opponents to slow them down; this type of thing should be customisable."

## Decision

`WEAPONS` (`sim/weapons.js`) is a table: `effect` (`blast` cone behind, `drop` hazard, `pulse` ring), `cost`, `range`/`radius`, `slow`, `seconds`, `color`. A project chooses a weapon and a cost (1-6). `Ship.charge` rises by one per pint; `WeaponSystem` (pure sim) answers `canFire`, `fire` and `update`; victims are slowed with `Ship.applySlow`, which eases back to full speed. The presentation: black smoke sprites from the attacker (`gfx/smoke.js`), a smoky screen overlay on whoever is slowed, and a smoke trail off any slowed ship.

## Consequences

* A new weapon is a table entry; a new kind of effect is one branch plus a particle effect.
* Only the player collects pints today, so only the player fires. Per-ship `charge`, `fireCool` and `slowMul` already allow anyone to.
* The player's own cloud sits around the chase camera for a moment; it is tuned to not blind the player but is the most subjective part of the effect.

## Alternatives considered

A hard-coded exhaust (not customisable); an inventory of power-ups (a bigger design than asked for).
