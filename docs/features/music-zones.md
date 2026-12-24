# Music zones

Every DJ has a few tricks for a breakdown. These are the track's. A zone is a per-piece audio treatment, chosen in the inspector. While the player is on a zone piece, `ReactiveMix` applies it; leaving the zone opens everything back up (opening is fast, the "snap").

Definitions: `src/sim/zones.js`. Audio: `src/audio/reactiveMix.js`.

| Zone | Music effect | Visual |
|---|---|---|
| **none** | Untouched | |
| **tunnel** | Low-pass at 650 Hz | Violet arches over the road |
| **echo** | Echo send raised to 0.62 (beat-synced delay) | Cyan chevrons |
| **worm** | Low-pass starts at 380 Hz and sweeps open to 7 kHz toward the exit; echo 0.5; a soft rising noise | Closed shader tube and cockpit camera, see [Wormhole](wormhole.md) |
| **hype** | High-pass sweeps up to ~1.8 kHz across the run, plus a rising noise riser | Square gate frames |

## Zone runs

`zoneT` (0..1) is the player's progress through the **contiguous run of pieces sharing the zone**, not through a single piece. Three riser pieces in a row build one long riser; the sweep completes at the end of the last one. See `race/audioState.js`.

## Using them well

Zones work best lined up with the song's structure: a **hype** riser over the build before a drop, a **tunnel** or **echo** across a breakdown, a **worm** that opens into the final drop. The John B Keane track does exactly this; its layout file annotates each section by beat.
