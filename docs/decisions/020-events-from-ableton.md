# 020. Instrument events come from every track of the .als, classified by role

**Status:** Accepted

## Context

To match the road to the bass, hats and synths we need to know when each plays. The set already has it: audio clips are one hit each, MIDI clips hold the notes.

## Decision

`tools/lib/tracks.mjs` reads every audible track and unrolls MIDI clips through their loops. `roles.mjs` assigns kick, snare, hat, perc, bass, synth or vocal from the track name, a drum rack's pads (standard pitches directly; custom racks by how each pad is played) or the median pitch; `--role` overrides, including per pad. `events.mjs` packs the result into 16th-note ticks (`events.json`, committed; it describes the arrangement, not audio).

## Consequences

* One mechanism serves the scenery, the taps and notes, and the layout generator (`sections.mjs`).
* The rules are heuristic: the Drowsie Maggie drum rack uses a custom layout and was classified by playing pattern, not by listening. Check the printed role list on every import.
* A sidechain "ghost kick" (Oro Mo Bhadin) is a kick as far as events go, which is why section detection averages all instruments instead of trusting the kick.
* Events beyond the bounce are dropped: an arrangement can run far past the exported mix.

## Alternatives considered

Audio onset detection on the mix (fragile, no pitch, no per-instrument split); hand-typed hit lists.
