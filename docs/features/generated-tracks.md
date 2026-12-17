# Generating a track from a song

For a song with no hand-built layout, the importer builds the track from the song's own arrangement (`tools/lib/generateFromEvents.mjs`). John B Keane keeps its hand-built layout; the others (Oro Mo Bhadin, Yu Ming Lush, Well Below Remix, Mumbro Top, Drowsie Maggie) are generated.

## How it reads the song

1. **Instrument tracks.** `tools/lib/tracks.mjs` reads every track of the `.als`: audio clips give one onset each, MIDI clips give their notes (unrolled through the clip's loop). `roles.mjs` decides what each track is (kick, snare, hat, perc, bass, synth, vocal) from its name, a drum rack's pads, or the median pitch. See [Adding a song](../guides/adding-a-song.md#instrument-roles).
2. **Energy.** `sections.mjs` averages how busy each instrument is per bar. Looking at *all* instruments matters: a sidechain "ghost kick" keeps ticking through breakdowns, so the kick alone lies.
3. **Sections.** A run of two or more quiet bars is a **breakdown**; the first loud bar after it is a **drop**; the eight beats before a drop are a **build**; the first and last loud bars bound the intro and outro.
4. **What kind of breakdown** (`classifyBreak`): a break of at least 16 beats whose synth plays 5.5 or more notes a bar is an **arpeggio**; otherwise, with fewer than 6 hat and percussion hits a bar, it is **airy** (held pads); anything else (or a shorter break) is an **overtake** stretch. Runs of 3 or more bars in a drop where the synth plays 8 or more notes a bar are **arpeggio drops**.

## How it lays the road

| Song | Track |
|---|---|
| Intro / outro | Calm pieces in an **echo** zone |
| Build | **Hype** (riser) zone with straights, a booster and a pair of 45s leading into the drop |
| Bass comes in | A **sharp** 90 |
| Drop | A **jump** that lands on the downbeat (when the previous one was far enough back) or a **booster** on it |
| Inside a drop | The loudest instrument of each bar chooses the shape: **bass** -> long banked sweeps and wall rides; **hats/snare** -> zig-zag corner pairs; **percussion** -> gauntlets, steeps, hills and the odd loop |
| Breakdown, arpeggio | **Wormhole** zone: sharp corners and 45s, turn after turn |
| Breakdown, airy | **Echo** zone: big floaty **leaps**, so the pads hang in the air with you |
| Breakdown, other | **Tunnel** zone: open straights with **orb trails**, room to overtake and collect |
| Arpeggio inside a drop | Chains of **sharp corners** |
| End of the last loud stretch | A 40-beat **wormhole**, then a **jump finish** |

All pieces are whole beats and start on bar lines the instruments hit. A heading budget keeps the circuit from spiralling, and the generator tries up to 60 seeds, keeping the first whose road never comes within 55 units of itself (the same test `test/layouts.test.mjs` runs).

## The catalogue

| Song | BPM (measured) | Beats | Pieces | Notes |
|---|---|---|---|---|
| John B Keane | 130 | 724 | 163 | Hand-built; drink pints and the "in moderation" cue |
| Oro Mo Bhadin | 132.02 | 839 | 201 | Full kit, bass, hats, melody; reversed vocal chop as the boost |
| Yu Ming Lush | 131.96 | 848 | 193 | Bodhran percussion; long quiet intro; no hats |
| Well Below Remix | 130.01 | 424 | 100 | Hats, snare, rim, lush synth; vocal swell as the boost |
| Mumbro Top | 132.00 | 448 | 101 | Sparse kick, busy hats, bodhran; banshee wail as the boost |
| Drowsie Maggie | 132.00 | 866 | 201 | **Unfinished**; uses the 6 Nov bounce while the .als is from 11 Nov |

Re-run `sh tools/import-catalogue.sh` after changing a project or re-bouncing. After changing the generator, `npm run regenerate-layouts` (or `-- <song-id>`) rebuilds every track from the stored `events.json` without the Ableton projects; a song with a hand-built layout takes that file's.

## Limits

* Section detection is energy-based and has no idea of "this is a chorus". Songs with a very flat arrangement get few landmarks.
* Hand-tuning wins: put a `tools/layouts/<id>.mjs` in place to override (see [Hand-building a layout](../guides/hand-building-a-layout.md)).
* Instruments the rules misread can be fixed with `--role`, including per drum pad.
