# The rhythm layer

The road plays the song, and if you drive it well, so do you. For songs imported with their instrument tracks (`events.json`), the road fills with things that land exactly on the kick, snare, hats, bass and melody, so a perfect run feels like tapping along while you drive. [Decision 018](../decisions/018-rhythm-spawner.md) explains why it works this way.

## How busy it is

The song has far more hits than a player can use, so the road shows a fraction (`STRIDE` in `src/sim/rhythm.js`): one in three taps, one in four hat orbs and notes, one in two bass orbs. Hurdles are one in sixteen taps. In a **breakdown** (the `tunnel` zone) every hat orb stays, so the curve they draw is unbroken, the rest thin out, and there are no hurdles. Risers (`hype`) have no hurdles either.

Where the track has a **surf line** (a curve of orbs up and down a run of banks, see [Racing](racing.md#surf-lines)), the road is left to it: taps and bass orbs sit on the line, hats and notes stay away.

## What you see and hit

Each element of the song has its own colour and job, like the lanes of a rhythm game. Not every hit gets an object: they are spaced out so there is room to play.

| Element | Becomes | What it does |
|---|---|---|
| **Hats** (or percussion) | **Green orbs** on the off-beat "and", at most one a beat | Small boost, a tiny tick |
| **Snare** (or the kick, if the song has no real snare) | **Tap**: a magenta orb, one every two beats at most | Small boost and a streak. Every sixteenth snare is a **hurdle** instead: a striped fence with a gap in the road behind it. Hop it on the backbeat, smash through it with a boost, or ride the bank round it if it's on a corner; run into it without a boost and you crash. The gap makes you dip, and only swallows you at a crawl |
| **Synth / melody** | **Note**: a blue orb in a lane that follows the melody's pitch (high notes on the right) | Boost and a soft pluck *at that note's pitch* |
| **Bass** | **Sub orb**: a violet orb, at most every eight beats | A big boost; also charges the weapon by half a pint, so songs with no pints still arm it |
| Hats / bass / kick | Posts, pillars and road bands (scenery) | Flash and surge on every hit |

All the orbs are the same shape and float at the same height (`ORB_HEIGHT`); only the colour says what they are. Hats, taps and bass orbs share **one curve** that swings from side to side once in 16 beats, so together they draw a line to follow.

Hurdles are **only for the player** (the AI drives through them): they are the dance, not a hazard. The HUD's **BEAT** box shows your streak of taps and green orbs.

Which racer gets the most from which orb is in [Menu, characters, leagues and challenges](menu-and-leagues.md).

## Why a perfect run feels like tapping

Objects are not fixed on the track. Each is **spawned ahead of you, a few beats before its note, at a distance computed from your speed at that moment** (`s = you + speed * 0.5 s per beat * beats-to-go`). Whatever speed you are doing, it reaches you exactly as the note sounds. Steer into a tap and you hit it on the beat; the boost tick lands with the snare. Keep a steady speed and everything arrives on time; a big boost or a crash changes what you meet next, not whether it is in time.

The scenery (posts, pillars, bands) glows to the song clock, so the whole road pulses with the arrangement. The track itself (the pieces) is separate: it was generated from the same song's structure (see [Generating a track from a song](generated-tracks.md)).

## The boost sound

Boosts used to be a harsh noise sweep. Now:

* Boosts used to cut across the song, because there are many of them. Now the sample plays at about a fifth of its old level, **at most once every two beats**, lands on the **next beat**, is cut to a beat and a half, and the mix's "thinning" on a boost is mostly gone (a 110 Hz lift instead of 380). The rhythmic feedback comes from the orbs' own tiny sounds instead.
* If the song has a `boost` sample, that plays instead: a slice of the artist's own sound (for example a reversed vocal chop, a pad swell or a guitar note), loudness-normalised and low-passed at import, with a soft attack, a long fade and a gentle low-pass in the game, through the effects bus so it shares the music's echo.
* It is **quantised to the song's next 16th note** (unless you are within 40 ms after one), so it lands in the groove instead of fighting it.
* Without a sample it is a quiet sine swell with a breath of filtered noise.
* The mix's "lift" on a boost is gentler (a 160 Hz high-pass instead of 380 Hz).

Taps and notes have their own tiny sounds (`SoundEffects.tap`, `pluck`), kept very quiet so they sit under the song.

## Tuning

| Knob | Where |
|---|---|
| How far ahead things appear | `LOOKAHEAD_BEATS` in `src/sim/rhythm.js` |
| Tap spacing; the curve | `thin(..., 2)`; `SWING` and `SWING_BEATS` there |
| The gap behind a fence; how much boost smashes it | `FENCE_GAP`, `GAP_FALL`, `SMASH_BOOST` in `src/sim/constants.js` |
| Note lanes and how fast they can move | `NOTE_LANE_LIMIT`, `MAX_LANE_STEP` |
| Boost sizes | `TAP_BOOST`, `NOTE_BOOST` in `src/sim/constants.js` |
| Scenery pool sizes and brightness | `POOL`, `DIM` in `src/gfx/rhythmScenery.js` |
| Boost sample level | `BOOST_SAMPLE_GAIN` in `src/audio/soundEffects.js` |
| Which role backs the taps / posts | `chooseRoles` in `src/sim/rhythm.js` |

## Files

`sim/rhythm.js` (the spawner: pure) · `race/rhythmTracker.js` (spawns pickups and scenery, keeps score) · `gfx/rhythmScenery.js` (posts, pillars, bands) · `gfx/pickupMeshes.js` (orbs) · `sim/fence.js` (a hurdle and its gap) · `gfx/fenceMesh.js`, `gapMesh.js` (how they look) · `audio/soundEffects.js` (boost, tap, pluck) · tools: `tools/lib/tracks.mjs`, `roles.mjs`, `events.mjs`.
