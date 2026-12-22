# 034. Songs are laid along the track at race pace, not cruise pace

**Status:** Accepted; the pace is now 1.55 and a song pull keeps racers in step ([042](042-song-sync.md))

## Context

A piece's length is a multiple of `BEAT_UNITS` (10 units). Until now one beat of the song was 10 units of track, which is the distance you cover at **cruise** speed (`V0`, nothing held). Nobody races at cruise: players hold the throttle (×1.25) and pick up boosts from orbs, pads, drifts and tricks. Races finished about halfway through the song, so the builder's timeline, FILL TO SONG and the generated tracks all promised more song than a race ever reached.

## Decision

* **`RACE_PACE = 1.75`** in `src/sim/constants.js`, and `UNITS_PER_BEAT = BEAT_UNITS × RACE_PACE`. One beat of the song is 17.5 units of track.
  * Piece geometry is unchanged, and pieces are still multiples of `BEAT_UNITS`, so share codes and saved tracks load the same.
  * What changes is how much song a piece lasts. The timeline, the inspector, the palette, FILL / TRIM TO SONG, the pint positions (`beatToTrackS`) and the song-length checks all read `UNITS_PER_BEAT` through `sim/tempo.js`.
* **Where 1.75 comes from.**
  * A simulated racer that holds the throttle and picks up an orb every beat or two averaged 1.5–1.6 times cruise speed, crashes included.
  * In play testing the owner finished nearer 2.
  * 1.75 sits between the two. A slightly short track is better than a long one: the song plays out after the finish (below), whereas a long track would outlast its song.
* **Generated tracks are built on the paced timeline.** `generateFromEvents` stretches the arrangement by `RACE_PACE` (it scales the events' `tick`), so drops, breakdowns and builds land at their place in the song as raced. The clip-density generator targets `UNITS_PER_BEAT`.
* **Hand-built layouts must fit.** `tools/lib/handLayout.mjs` uses `tools/layouts/<id>.mjs` only if it lasts the song (within 8 beats); otherwise it warns and a track is generated. John B Keane's layout was built at cruise pace and was retired; the owner is building their own tracks.
* **The AI races like a player too.** It holds the throttle (`THROTTLE`, shared with the player's input) and gets a boost of 0.5 every beat at 120 BPM (`AI_BOOST`, `AI_BOOST_BEATS`), standing in for the rhythm orbs that only the player can collect. That gives it 1.4–1.55 times cruise speed on its own, and the rubber band adds up to 16% when it is behind. Stronger boosts made bots overshoot jumps and never finish.
* **The song plays out after the finish.** It stops looping (`AudioEngine.playOut`) and runs to its end under the results, until the player picks what to do next.

## Consequences

* Tracks have about 1.75 times as many pieces for the same song. The generated catalogue was regenerated.
* A racer who crashes a lot finishes after the song has ended. The song loops while racing, so they hear it from the top again.
* If play testing shows a different typical pace, change `RACE_PACE` and run `npm run regenerate-layouts`.
