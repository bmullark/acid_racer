# 006. Tracks are hand-built per song, with a generator as a fallback

**Status:** Accepted

## Context

"Create a race track that fits the song" needs judgement: which section is a drop, where a jump should land on a crash cymbal, where the wormhole belongs.

## Decision

If `tools/layouts/<id>.mjs` exists the importer uses it. It is a small DSL: `sec(name, startBeat, zone, tokens)` appends pieces and throws if the running beat does not match the section's start. Otherwise `generateLayout` builds a density-based track from the clip positions. A table of corner-pair directions (`PAIR_OPS`) is found by random search so the circuit never crosses itself; a test pins that.

## Consequences

* The John B Keane track is laid out section by section (intro, kick-in, riser, drop 1/2, breakdown, final drop, wormhole, jump finish, outro).
* Editing the layout means regenerating the `layout` in `song.json`; when audio is unavailable, patch the JSON from the `.mjs` directly (what we did for the terrain update).
* Changing the pieces in a layout can break the no-crossing test and need a new `PAIR_OPS` search.

## Alternatives considered

Fully generated tracks only (bland); fully free-form (no connection to the song).
