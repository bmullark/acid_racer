# The rhythm layer

A track can be *played by its own song*. For songs imported with their instrument tracks (`events.json`), the road fills with things that land exactly on the kick, snare, hats, bass and melody, so a perfect run feels like tapping along while you drive. [Decision 018](../decisions/018-rhythm-spawner.md) explains why it works this way.

## What you see and hit

| Instrument | Becomes | What it does |
|---|---|---|
| **Snare** (or the kick, if the song has no real snare) | **Tap**: a magenta hex pad on the road, alternating left and right lanes, one every two beats at most | Collect it for a small boost, a soft tick, and a streak. Miss one and the streak resets |
| **Synth / melody** | **Note**: a green gem floating in a lane that follows the melody's pitch (high notes on the right) | Collect it for a boost and a soft pluck *at that note's pitch*, so your path plays along |
| **Hats** (or percussion) | **Posts** beside the road, alternating sides | Flash on every hit |
| **Bass** | **Pillars** beside the road, taller for lower notes | Surge on every bass note |
| **Kick** | **Bands** across the road surface | Flare on every kick |

The HUD's **BEAT** box shows your current tap streak and `hits/total`.

## Why a perfect run feels like tapping

Objects are not fixed on the track. Each is **spawned ahead of you, a few beats before its note, at a distance computed from your speed at that moment** (`s = you + speed * 0.5 s per beat * beats-to-go`). Whatever speed you are doing, it reaches you exactly as the note sounds. Steer into a tap and you hit it on the beat; the boost tick lands with the snare. Keep a steady speed and everything arrives on time; a big boost or a crash changes what you meet next, not whether it is in time.

The scenery (posts, pillars, bands) glows to the song clock, so the whole road pulses with the arrangement. The track itself (the pieces) is separate: it was generated from the same song's structure (see [Generating a track from a song](generated-tracks.md)).

## The boost sound

Boosts used to be a harsh noise sweep. Now:

* If the song has a `boost` sample, that plays instead: a slice of the artist's own sound (for example a reversed vocal chop, a pad swell or a guitar note), loudness-normalised and low-passed at import, with a soft attack, a long fade and a gentle low-pass in the game, through the effects bus so it shares the music's echo.
* It is **quantised to the song's next 16th note** (unless you are within 40 ms after one), so it lands in the groove instead of fighting it.
* Without a sample it is a quiet sine swell with a breath of filtered noise.
* The mix's "lift" on a boost is gentler (a 160 Hz high-pass instead of 380 Hz).

Taps and notes have their own tiny sounds (`SoundEffects.tap`, `pluck`), kept very quiet so they sit under the song.

## Tuning

| Knob | Where |
|---|---|
| How far ahead things appear | `LOOKAHEAD_BEATS` in `src/sim/rhythm.js` |
| Tap spacing, lanes | `thin(..., 2)` and `TAP_LANES` there |
| Note lanes and how fast they can move | `NOTE_LANE_LIMIT`, `MAX_LANE_STEP` |
| Boost sizes | `TAP_BOOST`, `NOTE_BOOST` in `src/sim/constants.js` |
| Scenery pool sizes and brightness | `POOL`, `DIM` in `src/gfx/rhythmScenery.js` |
| Boost sample level | `BOOST_SAMPLE_GAIN` in `src/audio/soundEffects.js` |
| Which role backs the taps / posts | `chooseRoles` in `src/sim/rhythm.js` |

## Files

`sim/rhythm.js` (the spawner: pure) · `race/rhythmTracker.js` (spawns pickups and scenery, keeps score) · `gfx/rhythmScenery.js` (posts, pillars, bands) · `gfx/pickupMeshes.js` (tap and note meshes) · `audio/soundEffects.js` (boost, tap, pluck) · tools: `tools/lib/tracks.mjs`, `roles.mjs`, `events.mjs`.
