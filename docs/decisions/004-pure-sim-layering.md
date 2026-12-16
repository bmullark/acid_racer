# 004. A pure `sim/` layer; dependencies point downward

**Status:** Accepted

## Context

A portfolio codebase has to be readable, and a game that will one day be raced online needs rules that can run on a server.

## Decision

`src/sim/` imports only `util/` and never touches the DOM, three.js, Web Audio or `window`. `gfx`, `audio`, `race` and `ui` read sim state and never mutate it outside a ship's own `step()`. One shared `app` context is passed instead of long argument lists. Files stay under about 300 lines (ESLint `max-lines` warns) and orchestrator classes compose small single-purpose modules. These rules were adopted from the author's `indy-kitty` project.

## Consequences

* The sim is unit-tested in Node and can be reused by a server for replay verification ([015](015-hosting-and-race-api.md), [016](016-multiplayer-model.md)).
* `Project` imports `gfx/themes.js` for the default theme (pure data). That is the one place a non-gfx layer reads a gfx file; acceptable because `themes.js` imports only `palette.js`.

## Alternatives considered

A flat module soup with a global store; one big `game.js` (what the first prototype was).
