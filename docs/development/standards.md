# Standards

The house rules. None of them are complicated, and all of them are there because we were caught out at some stage.

## Core principles

1. **Write it for the next person.** Code is read far more than it's written, and the next person is usually yourself with the context gone. Name things for what they are, keep functions short, and leave the *why* in a comment when the code can't say it.
2. **One source of truth.** Constants in `src/sim/constants.js`; pieces in `pieces.js`; zones in `zones.js`; colours in `palette.js` and `tokens.css`. Never duplicate.
3. **Small, composable files.** Build bottom-up: small single-purpose modules composed into a class that orchestrates them.
4. **The sim is pure.** It runs in Node and is what the tests exercise.
5. **Don't write code you don't need.** The best line is the one that isn't there. No handling for impossible cases, no abstractions for one use, no comments that restate the code.
6. **Every non-trivial change ships with tests and docs**, and passes `npm run check`.

## File size and composition

* **Soft cap ~300 lines** per file (ESLint `max-lines` warns; ~500+ is a defect). The largest files today are about 280 lines.
* One responsibility per file. If a file has a section comment like `// ---- pickups`, that section is probably its own module.
* When you touch a file near the cap, split it *as part of the change*. Don't add to it and leave it oversized.
* A class that orchestrates should read like a table of contents: short methods whose names describe the steps (`Ship.step`, `Track` construction, `Race.update`).

Examples of the pattern:

| Orchestrator | Composes |
|---|---|
| `gfx/world.js` | `trackMesh`, `decoration`, `wormhole`, `pickupMeshes`, `obstacleMeshes`, `gates`, `ground`, `sky`, `shipMesh`, `particles` |
| `race/race.js` | `playerInput`, `cameraRig`, `hud`, `effects`, `moderationCues`, `playerEvents`, `rivals`, `audioState` |
| `ui/editor.js` | `orbitCamera`, `piecePalette`, `inspector`, `timeline`, `hotkeys`, `layoutTools` |
| `audio/engine.js` | `graph`, `reactiveMix`, `soundEffects`, `analysis`, `demo` |

## State and no prop-drilling

All modules receive the single **app context** (`src/app/context.js`): `{ world, audio, project, editor, race, mode, setMode }`. A module takes `app` (or one narrow collaborator such as `world`), never a long argument list of values and setters. Panels that need the editor's state take the editor (`Inspector`) or a `view()` function (`Timeline`).

* **Project state** (pieces, name, song id) lives in `Project`, observed with `onChange`. Mutations go through its methods so undo and autosave stay correct.
* **Selection and preview** live in `Editor`.
* **Race state** lives in `Race` and the ships. Nothing outside `Race` mutates it.
* No module-level mutable state except UI singletons that genuinely are singletons (the toast timer).

## Layering

Dependencies point downward: `app` -> `ui` / `race` / `audio` / `gfx` -> `sim` -> `util`. `sim` imports only `util`. If you need DOM, three.js or Web Audio, you are not in `sim`.

## Styles and colours

* three.js colours come from `src/gfx/palette.js`.
* DOM colours are CSS variables from `src/styles/tokens.css` (`var(--acid)`, `var(--panel)`...). No hex or rgb literals in `base.css`, `builder.css` or `hud.css`.
* The timeline canvas has one `COLOR` table at the top of `ui/timeline.js`.
* To retheme the game, edit the two token files.

## Naming

* Files: `camelCase.js`, named for what they contain (`reactiveMix.js`, not `utils2.js`).
* Classes `PascalCase`, functions `camelCase`, constants `UPPER_SNAKE` (or `camelCase` for functions-as-constants).
* No abbreviations that cost the reader a lookup (`halfWidthLeft`/`halfWL` is the one exception in the track arrays, documented in `docs/architecture/simulation.md`).
* A function that returns a boolean reads as a question (`pieceAhead`, `crossed`, `isAirborne`).

## Comments and documentation

* Every module starts with a block comment: what it is, and the one thing a reader needs to know.
* Public functions and classes get a one-line JSDoc. Types are described in JSDoc where the shape isn't obvious (`@param {{...}}`).
* Comment the **why** (a trade-off, a tuning reason, a gotcha), never the **what**.
* Behaviour change -> update the matching file in `docs/`. New feature -> a feature doc and an entry in `docs/README.md`.

## Testing

See [Testing](testing.md). Short version: sim, track layouts and tool logic have unit tests under `test/`; run `npm test`. Rendering and audio are checked with the browser smoke list.

## Dependencies

Three.js is the game's only runtime dependency; the server adds `ws` and `better-sqlite3`. Do not add a framework or a state library; the app is small enough that plain modules and one context are clearer. Dev dependencies: Vite, ESLint.

## Branching and commits

```
main              always working
feature/<name>    new features
fix/<name>        bug fixes
chore/<name>      tooling, docs, refactors
```

* **Never push or merge to `main`.** Push the branch and open a pull request for a human to merge. Squash on merge.
* Commit message: `<type>: <short description>` with types `feat`, `fix`, `chore`, `docs`, `refactor`, `test`, plus an optional body explaining **why**.
* Before committing: `npm run check`.

## A note on TypeScript

The code is JavaScript with JSDoc. The sim's shapes (`Track`, `Ship`, pickups, song cues) are small and stable, so a move to TypeScript would be a mechanical, low-risk step when it is wanted: `src/sim/` is already pure and has no `any`-style dynamism. It hasn't been done because nothing has cried out for it yet.


## Append-only tables

`PIECES`, `ZONES`, `ITEMS`, `THEMES` and `WEAPONS` define the share-code format. Add new entries at the **end**; never reorder or delete (retire an entry by hiding it from the UI instead). `test/share.test.mjs` pins the order and fails if you break it. See [decision 014](../decisions/014-share-codes.md).

## Determinism

Anything in `src/sim/` must give the same result for the same track and inputs: no `Math.random`, `Date.now` or `performance.now`, and no dependence on frame rate. The AI gets a seeded RNG from the race. Replay verification and online racing depend on this ([016](../decisions/016-multiplayer-model.md)). Visual effects (smoke, particles) are outside the sim and may be random.

## Where decisions go

A choice that a reader would otherwise ask "why?" about gets a record in `docs/decisions/` (copy any record's shape, number it next, add a row to its README). A superseded decision stays, marked as such, with a pointer to its replacement. Plans go in `docs/roadmap.md`; the online plan in `docs/architecture/online.md`.
