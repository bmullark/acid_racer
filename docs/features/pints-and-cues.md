# Pints and song cues

It started with a sample of John B Keane saying "drink", and it would have been rude not to. A **cue** is a moment in the song, in beats. The importer reads cues out of the Ableton project: every audio clip with a given name becomes a cue of a given kind.

## The John B Keane rule set

* Every time the song plays the **"drink"** sample, a **pint of Guinness** floats on the track at that point.
* Collecting it plays the "drink" sample again, gives a **full speed boost for 1 second**, and the boost fades.
* When the song says **"in moderation"** (the `moderation` cue), any pint boost **ends immediately**, and the HUD says `...IN MODERATION`.
* Pints are the player's alone; the AI ignores them. The HUD counts them (`3/16`).

## How it works

```
Ableton .als ──import-song──► song.json cues [{beat, kind}]
                                   │
        Track(pieces, {cues}) ◄────┘   one `pint` pickup per `drink` cue at beatToTrackS(beat)
                │
   Ship.collectPickups ─► 'pickup' event ─► playerEvents ─► audio.playSample('drink') + HUD + burst
                                                │
                       ModerationCues.crossed(audio) ──► Race.endPintBoost()
```

* **Placement:** `beatToTrackS(beat) = PLAYER_START_S + beat * UNITS_PER_BEAT`. Lanes alternate left, centre, right, centre.
* **Sample:** `audio.playSample` plays the song's own recording straight to the master bus so it cuts through whatever filter the music is under.
* **Moderation:** `ModerationCues` watches `audio.songBeat()` between frames, handles the song looping, and reports when a cue is crossed. The race only reacts if a pint boost is active.
* **Timeline:** drink cues are gold ticks, moderation cues cyan ticks, so you can lay the track around them.

## Authoring tips

* Keep gauntlets away from the pint section (the layout tests enforce that no pint sits on a gauntlet).
* Pints can float over a jump gap (`h = 2.4` above the surface), which rewards a hop.
* Other cue kinds are stored in `song.json` and ignored by the game today; adding a new one is a small change in `trackPickups.js` and `playerEvents.js`.

See [Adding a song](../guides/adding-a-song.md).
