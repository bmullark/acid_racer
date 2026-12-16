# 005. Songs come from the author's Ableton projects; audio is never committed

**Status:** Accepted

## Context

The game is built around the author's own tracks and the samples inside them (the John B Keane project first; later oro_mo_bhadin, Yu Ming Lush and the unfinished drowsie_maggie).

## Decision

`tools/import-song.mjs` reads the `.als` (gunzipped XML) for the tempo and each clip's start/end in beats. `--cue kind=clipName` turns every audio clip with that name into a cue `{ beat, kind }`. The importer copies the exported mix and the cue samples (by clip name, from the project's parent folder) into `public/songs/<id>/` and writes `song.json` with the layout. The length of the song is measured from the exported mix, not the clips, because the arrangement can run past the bounce. Audio files are gitignored; `song.json` and the layout are committed.

## Consequences

* A fresh clone has no audio; run the importer (or the game falls back to the built-in demo song).
* The importer only knows what the `.als` knows: cue positions are arrangement beats, so they assume the bounce starts at beat 0.
* Only John B Keane has been imported so far.

## Alternatives considered

A hand-typed cue list (drifts from the project); analysing audio for the sample (fragile).
