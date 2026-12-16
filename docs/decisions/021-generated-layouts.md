# 021. Tracks for the catalogue are generated from the arrangement, hand-built only where it matters

**Status:** Accepted

## Context

"Create a racetrack that fits the song" for five more songs. Hand-building each one (as John B Keane's was) does not scale, and the instrument data now describes the structure.

## Decision

`generateFromEvents` reads the sections (`sections.mjs`: breakdowns, drops, builds, intro and outro from per-bar energy) and lays pieces on bar lines: echo in the intro and outro, riser before a drop, tunnel in a breakdown, a jump landing on the drop or a booster on it, a flavour chosen by the loudest instrument inside a drop (bass: sweeps and wall rides; hats: zig-zags; percussion: gauntlets, steeps and a loop), a wormhole and a jump finish at the end. Up to 60 seeds are tried and the first whose road never crosses itself wins. A `tools/layouts/<id>.mjs` always overrides it.

## Consequences

* Every imported song gets a plausible, tested track in one command.
* It is not as expressive as a hand-built layout (no jump on a specific crash cymbal); the override exists for songs worth the effort.
* Energy-based sections can't tell a chorus from a verse.
* Drowsie Maggie is unfinished and its current .als has no matching bounce; re-import after bouncing.

## Alternatives considered

Per-song hand layouts (does not scale); a single fixed template (ignores the music); machine-learned structure detection (heavy, opaque).
