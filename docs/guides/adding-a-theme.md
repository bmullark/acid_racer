# Adding a World (Theme)

The easiest thing to add in the whole project, so a grand place to start. A theme recolours the sky, fog, ground grid and road ([decision 011](../decisions/011-live-theme-palette.md)).

1. Copy the `acid` entry in `THEMES` (`src/gfx/themes.js`) to the **end** of the table (the order is part of the share-code format) and change the values. All colours are linear RGB triples (0..1) except `fog` and `grid`, which are hex numbers.
2. That is all the code. The builder's preset select, the colour pickers' defaults and the share code pick it up.
3. Add it to the id list in `test/share.test.mjs` (`THEME_IDS`).
4. Look at it in the builder **and** in a race: fog and the wormhole tube read differently from the builder view. Check that pints, pads, obstacles and portals stay readable (their colours are not themed).
5. Add a row to the table in `docs/features/worlds.md`.

To theme a new part of the scene: add the key to the theme objects, copy it into the live palette in `applyTheme` (`src/gfx/palette.js`), and read it where the mesh is built. Remember a theme change rebuilds the track meshes, not individual materials.
