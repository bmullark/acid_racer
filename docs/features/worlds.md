# Worlds

A race can feel like a different place. Each project has a **theme**: `{ preset, custom }`.

| Preset | Look |
|---|---|
| ACID | The original purple / magenta night with a striped sun |
| ICE | Deep blue, cyan edges, white sun |
| INFERNO | Red-orange sky, yellow edges |
| TOXIC | Green on black |
| MONO | Greys with a red sun and centre line |

Under the preset are four colour pickers that override one thing each:

| Colour | Changes |
|---|---|
| SKY | Horizon colour (the dome gradient, fog and background derive from it) |
| ROAD | The road surface (the alternate stripe is a lighter mix) |
| EDGE | Road edges and rails |
| NEON | Wall tint, centre line, ground grid and the sun |

Picking a preset clears the overrides; **RESET COLOURS** clears them without changing the preset. Everything is saved with the project and travels in share links (3 bytes per overridden colour).

Pints, boost pads, obstacles and portals keep their colours in every world so they stay readable.

## Adding a preset

Add an entry to `THEMES` in `src/gfx/themes.js` (all keys; copy `acid`). Append it at the end of the table: the table order is part of the share-code format. No other code changes.
