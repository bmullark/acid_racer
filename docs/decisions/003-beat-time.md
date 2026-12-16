# 003. Time is beats: 10 track units per beat, piece lengths in whole beats

**Status:** Accepted

## Context

The soundtrack is the point. A track should line up with a song's structure (drop, breakdown, riser), and the same track must work at any tempo.

## Decision

`BEAT_UNITS = 10`: cruise speed `V0 = 20` at 120 BPM covers 10 units per beat, and every piece length is a multiple of 10, so each piece is a whole number of beats. The race advances a fixed 1/60 s step scaled by `bpm / 120`, so the track is geometrically identical at any BPM. `beatToTrackS(beat)` maps a song position to the nominal track position.

## Consequences

* A hand-built layout can be checked by arithmetic (`sec()` in `tools/layouts` throws if a section starts on the wrong beat).
* Boosts, crashes and jumps make the player drift off the nominal position, so anything placed by song beat (pints) drifts against the song. Accepted; see [007](007-pints-and-cues.md).
* Constants are tuned at 120 BPM, never at the song's tempo.

## Alternatives considered

Seconds-based layouts (break when tempo changes); variable-length pieces (cannot be placed against a song by counting).
