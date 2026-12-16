# 007. Pints are song cues: a drink sample places a pint, "in moderation" ends the boost

**Status:** Accepted

## Context

The first concrete game idea: when the song says "drink", a pint of Guinness is on the track; collecting it plays that sample and boosts for a second; the next bar says "in moderation" and the boost ends.

## Decision

Each `drink` cue becomes one `pint` pickup at `beatToTrackS(cue.beat)`, in a cycling lane. Collecting it plays the song's own `drink` sample (`playSample`, which bypasses the music filters), gives a full boost for `pintHold = 1 s`, and adds a charge for the weapon ([012](012-weapons.md)). `ModerationCues` watches `audio.songBeat()` (including loops) and, on each `moderation` cue, ends the boost. Only the player collects pints.

## Consequences

* A pint's position is nominal; boosts and crashes mean you meet it earlier or later than the song says it. The audible link is the sample you trigger, not the pint's position.
* The AI does not steer toward pints, so rivals collect about 6 of 16 by chance (they are not allowed to collect them anyway).
* The "moderation" cut-off has been exercised in unit logic but not by ear in the browser.

## Alternatives considered

Pints placed by song time (unreachable when you are fast); every pint cancelled by distance (loses the musical punchline).
