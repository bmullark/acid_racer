# 019. Measure the beat-grid offset and tempo drift from the mix

**Status:** Accepted

## Context

Clip positions come from the `.als`; the audio comes from an MP3 bounce. An encoder pads the start by tens of milliseconds and a bounce can run a hair fast or slow against the set's tempo. For a rhythm layer that is meant to feel tapped in time, 50-100 ms is audible.

## Decision

The importer low-passes the mix, takes its onsets, and slides the set's kick positions over them in 120-beat windows. A straight-line fit of the window offsets gives `offset` (seconds before beat 0) and a corrected `bpm` (limited to 0.2%). A **lock confidence** (best score over the average) warns when the `.als` and the mix don't match. Raw kick beats are used, not the packed 16th-note ticks, because quantising them to 16ths (114 ms at 132 BPM) swamped the measurement.

## Consequences

* All six imported songs lock with confidence 3.7 to 11.8. Oro Mo Bhadin runs about 0.02% fast (132.025), Yu Ming Lush about 0.03% slow.
* `songBeat()` is `(songTime - offset) * bpm / 60`, so the correction needs no other code change.
* Whole-beat shifts cannot be told apart in a periodic kick pattern, so the search stays within -0.12 to +0.3 s.
* John B Keane re-measured to 0.122 s; its cue positions are unchanged.

## Alternatives considered

Trusting offset 0 (late taps); asking the artist to export with zero padding (not controllable); a fixed 25 ms fudge (wrong per song).
