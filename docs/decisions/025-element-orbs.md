# 025. Each instrument gets its own orb, hurdle or cone, spaced out and tied to the song

**Status:** Accepted; the cones and the weaving hats were replaced by [047](047-surf-flow.md)

## Context

The orbs worked; the request was for them to stand for specific elements (green for hats, a timed jump for a snare, a shuffle that makes you weave left-right-left), not to meet every hit, to feel like Guitar Hero but remain an illusion.

## Decision

`RhythmSpawner` now makes: green hat orbs on the off-beat (a shuffle: alternating lanes), magenta snare taps, blue melody gems, orange bass orbs (rare, big, charging the weapon), a **hurdle** on every eleventh snare (hop it), and **slalom cones** in the lane opposite the hat orbs one phrase in five. Spacing rules keep them from crowding and from overlapping each other. Hurdles and cones are player-only (`playerOnly`), so the AI is not punished for a dance it cannot see. Obstacles got per-obstacle `height`, `reach` and `depth`, and meshes live on the obstacle so they can be added mid-race. The generator also starts a sharp corner where the bass comes in.

## Consequences

* Both rewards (orbs) and demands (hurdles, cones) follow the music.
* The hop window over a hurdle is about a beat and a half wide because a hop lasts three beats; it rewards timing without requiring precision.
* An illusion: nothing is checked against the beat except where the objects are, so a steady line through the green orbs really does look and feel in time.
* Hat density depends on the song: Yu Ming Lush has none, so percussion stands in.

## Alternatives considered

Every hit gets an orb (unplayable and cluttered); a button-press timing game (a different game; listed on the roadmap as tap grades).
