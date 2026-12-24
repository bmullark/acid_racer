# Hand-building a layout

The generator does a decent job, but it has never been to a gig. When a song deserves better, build its track yourself. A hand-built layout is a small script in `tools/layouts/<id>.mjs` that lays pieces against the song's sections. The importer uses it automatically and the result is written into `song.json`. The John B Keane numbers below are a worked example; that track is generated now. If you only want to change a few pieces of a generated track, copy `tools/layouts/double-dropping-yokes.mjs`, which adds two portals to one.

## 1. Read the arrangement

Find where the song changes: when the kick enters, builds, drops, breakdowns. In Ableton, note the beat of each. A beat is a beat of the arrangement (bar 1 = beat 0). The John B Keane sections:

| Beats | Song | Track |
|---|---|---|
| 0-48 | field recording, no kick | gentle bends, hills, echo zone at the start |
| 48 | kick enters | a booster marks it |
| 112-144 | operator then flute: a build | short build, then a riser zone |
| 144-272 | the drink drop | corners, wall rides, a jump; pints every 8-16 beats |
| 272-336 | breakdown | tunnel zone, echo, then a riser |
| 336-528 | second drop | jumps, wall rides, gauntlets; the crash at 464 lands on a jump |
| 528-560 | lush break | tunnel, then a riser |
| 560-640 | final drop | everything on |
| 640-680 | | **wormhole** |
| 680-688 | | **jump finish** |
| 688-724 | closing phrase | echo outro |

## 2. Write it

Piece lengths in beats: `straight 4, short 2, left45 4, right45 4, left90 6, right90 6, hillup 4, hilldown 4, jump 8, booster 4, wallride 6, gauntlet 4`.

```js
sec('drop 1a', 144, 'none', 'left90 right90 straight wallride wallride booster jump straight ...');
sec('wormhole', 640, 'worm', 'booster straight+ left45 right45 straight hillup hilldown booster straight+ straight');
```

`sec(name, startBeat, zone, tokens)` appends the pieces and **throws if the layout isn't at `startBeat`**, so a section that is too long or short fails loudly with its name. A trailing `+` on a token adds an orb trail.

## 3. Rules that make a track feel right

* **Balance turns and hills** within a section so the circuit doesn't spiral or climb away.
* **Mark transitions with a piece:** a booster on the kick entry, a jump on the crash cymbal, a riser zone before a drop.
* **Keep gauntlets off the pints.**
* **End a tube with open track:** put the jump right after the wormhole.
* **Total must equal the song:** the file throws unless it sums to the right number of beats.

## 4. Stop it crossing itself

Long tracks can fold back over themselves. Consecutive pairs of 90s are the usual culprits, so the John B Keane file stores an array `PAIR_OPS` choosing each pair's directions (`0` = left+left, `1` = right+right, `2` = left+right, `3` = right+left). Find a good set by trying random combinations and keeping one where `layouts.test.mjs`'s "never crosses itself" check passes.

## 5. Check it

```bash
npm run import-song -- ...      # regenerates song.json with your layout
npm test                         # sums to the song? crosses itself? pints on gauntlets?
```

Then open the builder, race it and iterate.
