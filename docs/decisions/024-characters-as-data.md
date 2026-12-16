# 024. Racers are data: stats and per-orb affinities

**Status:** Accepted

## Context

Five racers (Paddy Lotsy the Pintman, Viper Higgins, Gerry Hannon in the yellow suit, John B Keane, a performative Irishman) with varying speed, acceleration and different orbs working better for different characters.

## Decision

`sim/characters.js` holds each racer's colours, look, blurb and stats: `speed`, `accel`, `handling`, `boost`, `weapon`, `trick`, `startCharge` and an `orb` table of multipliers per pickup kind. A `Ship` carries its stats and applies them where the number is used (target speed, response, steering, boost multiplier, pickup boost and charge, weapon duration, trick reward). The AI field is every other racer with their own stats and an `ai` skill. The menu reads the same data for the cards.

## Consequences

* A new racer is a table entry; no code.
* Balance is by feel and unmeasured beyond tests that check the direction (a faster racer covers more ground; the specialist gets more from its orb).
* Names are as supplied; John B Keane was a real person, so the name may want clearing before the game is public.
* Ids are saved in challenge links, so the table is append-only.

## Alternatives considered

Per-racer code (does not scale, hard to tune); one shared handling model with only cosmetic differences (not the brief).
