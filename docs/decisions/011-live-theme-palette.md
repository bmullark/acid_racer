# 011. Themes rewrite a live palette; track meshes rebuild

**Status:** Accepted

## Context

Races should feel like different worlds, with some customisation.

## Decision

`gfx/themes.js` has five presets and `resolveTheme({ preset, custom })` merging four overrides (sky, road, edge, neon). `applyTheme` writes the result into the live `COLORS`/`HEX` objects in `palette.js`; mesh builders keep reading those at build time. `World.setTheme` is idempotent and recolours the sky, sun and fog; callers follow it with `setTrack` because vertex colours are baked. The theme lives in the project (and undo, export, share codes). Gameplay colours (pints, pads, obstacles, portals) are deliberately not themed.

## Consequences

* Almost no churn in the mesh builders.
* A theme change costs a full track rebuild (fine at this size).
* The UI chrome (CSS tokens) is not themed; the world is.

## Alternatives considered

Shader uniforms for every colour (rebuild-free, but touches every material); per-piece theming.
