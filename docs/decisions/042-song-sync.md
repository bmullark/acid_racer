# 042. Keeping the race in step with the song: a slower race pace, a song pull, and the finish on the outro

**Status:** Accepted

## Context

Races drifted out of step with their songs, worse the longer the track.

* In the builder, a piece that lined up with a point on the waveform came a little later in a real race.
* The song usually ended (and looped) before the race did.

Two causes:

* `RACE_PACE` (1.75) was too fast. Simulated on the shipped tracks, the AI pack averages 1.4–1.7 times cruise, about 1.5. The owner's races agreed: slower than 1.75.
* Nothing corrected a racer who fell behind. A crash or a slow start was never made up.

The fastest AIs also got stuck on three shipped tracks. A boosting ship flew off a leap past its landing into the next launch's gap, fell, respawned before the first leap, and did it again forever.

What a race should do: the song's last peak is the intense finish, and the outro plays over the results.

## Decision

* **`RACE_PACE = 1.55`**, the AI pack's average, near the low end of the measured range. `UNITS_PER_BEAT` is 15.5. The shipped tracks were regenerated. A builder track keeps its pieces, so it now lasts more of the song: the timeline shows it as it will race.
* **The song pull** (`songPull` in `sim/tempo.js`; `SONG_PULL_*` in `constants.js`).
  * When the player is more than 1 beat behind where the song says they should be (`beatToTrackS(songBeat)`), their speed multiplier grows, up to +20% at 7 beats behind.
  * On time or ahead there is no pull. A fast racer is never held back: making the music wait for you would punish good driving.
  * The race applies it to the player's input `speedMul`, from the audio clock. The sim stays pure, and a recorded input replays exactly.
  * Simulated, every AI that used to finish 30–55 beats after its song's finish now finishes within 3–4 beats of it.
* **The finish line is where the outro starts.**
  * The generator ends the track at the outro (`sections.mjs` `outroStart`). If no outro is found, or it seems to start before 60% of the song, the whole song is raced.
  * `song.json` stores the finish as `finishBeat` (the importer and `regenerate-layouts` write it).
  * The builder's FILL / TRIM TO SONG aim at it and the timeline marks it (FINISH · OUTRO). A song loaded from a file has none, so they aim at its end.
* **The outro goes with the finish.** A racer who crosses the line more than 2 bars before the outro (fast racers, who the pull leaves alone), or after the song has gone round, gets the music crossfaded to the outro over one beat, at the same place in the bar (`AudioEngine.skipTo`). A song with less than 2 bars of outro is left to play.
* **Road between launches.** The generator keeps 16 beats (160 units) of road after a leap or jump before the next one. `test/songStructure.test.mjs` now drives every character, not just one AI, round every shipped track.

## Consequences

* Generated tracks are shorter: a beat is 15.5 units, not 17.5, and the outro is no longer raced.
* A racer always hears the outro at the finish. An early finisher loses the rest of the last peak, and that seems the better trade.
* The pull is a catch-up mechanic. It applies to everyone online too: each racer is pulled toward their own song clock, which all start on the shared GO.
* Admin-edited default tracks on the server keep their own layouts, so they now last longer against the song than intended. Revert them or trim them in the builder. Their songs' outro skip still works, because `finishBeat` comes from the song, not the track.
* If play testing shows a different typical pace, change `RACE_PACE`, run `npm run regenerate-layouts`, and re-check with the simulation in `test/songStructure.test.mjs`.
