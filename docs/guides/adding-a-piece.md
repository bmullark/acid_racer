# Adding a Piece

A new piece touches the catalogue, the track model, sometimes the AI, and always the docs. We'll add a chicane.

1. **Catalogue** - add it to `PIECES` in `src/sim/pieces.js`:
   ```js
   chicane: { name: 'Chicane', len: 40, kind: 'road', glyph: '≀', color: '#00b0ff' },
   ```
   `len` must be a multiple of `BEAT_UNITS` (10). **Append** the entry to the end of `PIECES`: the table order is part of the share-code format ([014](../decisions/014-share-codes.md)); add the id to the pinned list in `test/share.test.mjs`. Optional fields: `rise` (net height), `turn` (radians, + = left), `bankGain` (bank per curvature; sweeps use 30), `loop`/`drift` (a vertical loop and its sideways shift), `jump` (a `kind: 'jump'` piece's launch profile: `JUMP` or `LEAP_JUMP` in `src/sim/constants.js`). The palette, hotkey labels, inspector and timeline pick it up automatically.
2. **Surface** - if it needs a new profile, give it a `kind` and handle it in `Track.layoutPieces` (`src/sim/track.js`): slope, curvature, `solid`/`rails` flags, walls. A `turn` field already bends the road and adds an outside wall.
3. **Ship behaviour** - if a ship has to react (like pads or ramps), add the flag array to `Track` and read it in `Ship` (one short method per concern).
4. **AI** - teach `AIDriver.control` where to be on it (a lane, centred, or the wall).
5. **Renderer** - if it needs special geometry, add a module in `src/gfx/` and compose it in `World.setTrack`. Plain road variants need nothing.
6. **Tests** - in `test/track.test.mjs` assert its length and surface; in `test/ship.test.mjs` that a ship can finish a track containing it (the AI test course is a good place to add it).
7. **Docs** - the piece table in `docs/architecture/simulation.md` and, if players see it, `docs/features/racing.md`.
8. If it changes where the road goes (a loop, a big drift), re-run the no-crossing test on hand-built layouts and re-search `PAIR_OPS` if needed ([006](../decisions/006-layout-generation.md)).
9. Run `npm run check`.
