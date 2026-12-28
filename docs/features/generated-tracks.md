# Generating a track from a song

Hand-building a six-minute track is a labour of love. Doing it for the whole catalogue is just labour, so the importer does it. For a song with no hand-built layout, the importer builds the track from the song's own arrangement (`tools/lib/generateFromEvents.mjs`). Every shipped track is generated, one with two portals added by hand (John B Keane's hand-built layout was retired with the move to race pace).

## How it reads the song

1. **Instrument tracks.** `tools/lib/tracks.mjs` reads every track of the `.als`: audio clips give one onset each, MIDI clips give their notes (unrolled through the clip's loop). `roles.mjs` decides what each track is (kick, snare, hat, perc, bass, synth, vocal) from its name, a drum rack's pads, or the median pitch. See [Adding a song](../guides/adding-a-song.md#instrument-roles).
2. **Energy.** `sections.mjs` averages how busy each instrument is per bar. Looking at *all* instruments matters: a sidechain "ghost kick" keeps ticking through breakdowns, so the kick alone lies.
3. **Sections.** A run of two or more quiet bars is a **breakdown**; the first loud bar after it is a **drop**; the eight beats before a drop are a **build**; the first and last loud bars bound the intro and outro.
4. **What kind of breakdown** (`classifyBreak`): a break of at least 16 beats whose synth plays 5.5 or more notes a bar is an **arpeggio**; otherwise, with fewer than 6 hat and percussion hits a bar, it is **airy** (held pads); anything else (or a shorter break) is an **overtake** stretch. Runs of 3 or more bars in a drop where the synth plays 8 or more notes a bar are **arpeggio drops**.

## How it lays the road

| Song | Track |
|---|---|
| Intro | Calm pieces in an **echo** zone |
| Outro | Not raced: the **finish line** is where it starts, so the last peak is the finish and the outro plays over the results. Stored as `finishBeat` in `song.json`. (If no outro is found, or it seems to start before 60% of the song, the whole song is raced.) |
| Build | **Hype** (riser) zone with straights, a booster and a pair of 45s leading into the drop |
| Bass comes in | A **sharp** 90 |
| Drop | A **jump** that lands on the downbeat (when the previous one was far enough back) or a **booster** on it |
| Inside a drop | The loudest instrument of each bar chooses the shape: **bass** -> long banked sweeps, wall rides and sharp S-bends; **hats/snare** -> zig-zag corner pairs, **hairpins** (two sharps the same way: a 180) and **switchbacks** (a hairpin there and back); **percussion** -> gauntlets, square sharp corners round a booster, hairpins, steeps, hills and the odd inversion: a loop, then a corkscrew, then a turning corkscrew, and round again (a loop when a corkscrew will not fit) |
| Breakdown, arpeggio | **Wormhole** zone: sharp corners, hairpins and 45s, turn after turn |
| Breakdown, airy | **Echo** zone: big floaty **leaps**, so the pads hang in the air with you |
| Breakdown, other | **Tunnel** zone: open straights with **orb trails**, room to overtake and collect |
| Arpeggio inside a drop | Chains of **sharp corners** |
| End of the last loud stretch | A 40-beat **wormhole**, then a **jump finish** |

All pieces are whole beats and start on bar lines the instruments hit. Launches (leaps and jumps) get at least 16 beats (160 units) of road between them: a fast, boosting ship flies ~190 units off a leap, and used to land in the next launch's gap and respawn before it forever. A heading budget keeps the circuit from spiralling, and the generator tries up to 60 seeds, keeping the first whose road never comes within 55 units of itself (the same test `test/layouts.test.mjs` runs).

## The catalogue

| Track | Song | BPM (measured) | Beats | Finish (outro starts) | Pieces | Notes |
|---|---|---|---|---|---|---|
| **Inch Reef** | the legend (`john-b-keane`) | 129.99 | 724 | 689 | 233 | Drink pints and the "in moderation" cue; `--fit-drums` |
| **Strandhill** | is flying (`oro-mo-bhadin`) | 131.99 | 820 | 813 | 297 | Full kit, bass, hats, melody; reversed vocal chop as the boost |
| **Lahinch** | is mingin' (`yu-ming-lush`) | 131.94 | 822 | 821 | 290 | Bodhran percussion; long quiet intro; no hats |
| **Riley's** | State of (`well-below-remix`) | 130.03 | 528 | 511 | 192 | Mix: `ride_among_bushes.mp3`. Hats, snare, rim, lush synth; vocal swell as the boost |
| **Bundoran, The Peak** | has lost the plot (`mumbro-top`) | 131.99 | 480 | 462 | 173 | Sparse kick, busy hats, bodhran; banshee wail as the boost |
| **Enniscrone** | is drowsey (`drowsie-maggie`) | 132.00 | 866 | 857 | 306 | **Unfinished**; uses the 6 Nov bounce while the .als is from 11 Nov |
| **Kilkee** | Double Dropping Yokes (rework) | 130.03 | 596 | 595 | 212 | No Ableton set: borrows John B Keane's events. Two hand-placed [portals](portals.md#in-the-shipped-tracks) in `tools/layouts/double-dropping-yokes.mjs` |

Once the road is built, `tools/lib/songItems.mjs` lays the [portals](portals.md#in-the-shipped-tracks) or [pints](pints-and-cues.md#pints-on-the-other-songs) on it.

Re-run `sh tools/import-catalogue.sh` after changing a project or re-bouncing. After changing the generator, `npm run regenerate-layouts` (or `-- <song-id>`) rebuilds every track from the stored `events.json` without the Ableton projects; a song with a hand-built layout takes that file's.

## Limits

* Section detection is energy-based and has no idea of "this is a chorus". Songs with a very flat arrangement get few landmarks.
* Hand-tuning wins: put a `tools/layouts/<id>.mjs` in place to override (see [Hand-building a layout](../guides/hand-building-a-layout.md)).
* Instruments the rules misread can be fixed with `--role`, including per drum pad.
