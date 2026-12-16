# Architecture Overview

## Layers

```
                        ┌──────────────────────────────┐
                        │   src/main.js (bootstrap)    │
                        │   src/app/  (context, wiring)│
                        └──────────────┬───────────────┘
                                       │ one shared `app` object
        ┌──────────────┬───────────────┼────────────────┬──────────────┐
        ▼              ▼               ▼                ▼              ▼
   src/ui/         src/race/       src/audio/       src/gfx/      src/project.js
  (builder)       (race loop)     (music + fx)     (three.js)     (track model)
        │              │               │                │              │
        └──────────────┴───────┬───────┴────────────────┴──────────────┘
                               ▼
                         src/sim/   pure logic: Track, Ship, AI, constants
                         (no DOM, no three.js, no Web Audio - runs in Node)
```

The rule that keeps this readable: **dependencies point downward.** `sim` imports nothing from the other layers (only `util`). `gfx`, `audio`, `race` and `ui` read sim state and never mutate it from outside a ship's own `step()`. `app` is the only place that knows about all of them.

## The data flow of one frame

```
keyboard ──► PlayerInput ──► Ship.step() ──► ship state + events
                                  │                │
          Track (surface) ◄───────┘                ├─► playerEvents ─► SoundEffects, HUD, camera shake, particles
                                                   ├─► buildAudioState ─► ReactiveMix ─► Web Audio filters
                                                   └─► World.placeShip ─► three.js scene ─► canvas
```

* The **sim** advances in fixed 1/60 s steps scaled by `bpm / 120`, so a track plays identically at any tempo.
* The **race** turns sim *events* (`boost`, `crash`, `pickup`...) into sound, HUD messages, camera shake and particles.
* The **audio** layer turns sim *state* (air time, boost, zone, rivals...) into smoothed filter parameters every frame.
* The **renderer** copies ship state onto meshes. Nothing flows back.

## Module map

| Folder | Responsibility | Key files |
|---|---|---|
| `src/sim/` | Track surface model, ship physics, tricks, AI, collisions, all tuning constants | `constants.js`, `track.js`, `ship.js`, `aiDriver.js`, `pieces.js`, `zones.js` |
| `src/audio/` | Song loading and analysis, the Web Audio graph, reactive mix, one-shot effects, demo synth | `engine.js`, `graph.js`, `reactiveMix.js`, `soundEffects.js`, `analysis.js`, `demo.js` |
| `src/gfx/` | Everything three.js: scene, track meshes, scenery, pickups, wormhole shader, ships, sky | `world.js` composes the rest |
| `src/race/` | The race state machine and its collaborators | `race.js`, `playerInput.js`, `cameraRig.js`, `hud.js`, `playerEvents.js` |
| `src/ui/` | Builder mode: palette, inspector, timeline, orbit camera, hotkeys | `editor.js` composes the rest |
| `src/app/` | The shared context, mode switching, toolbar wiring, song library | `context.js` |
| `src/util/` | Math, formatting, DOM helpers | |
| `src/styles/` | CSS split by concern; `tokens.css` holds every colour | |
| `tools/` | Node CLI: import an Ableton project as a song | `import-song.mjs`, `lib/`, `layouts/` |
| `public/songs/` | The song library (audio gitignored) | `index.json`, `<id>/song.json` |
| `test/` | Node test runner suites for the sim, layouts, tools-adjacent logic | `*.test.mjs` |

## Technology choices

| Concern | Choice | Why |
|---|---|---|
| Language | JavaScript ES modules | No build-time type system needed for a project this size; JSDoc documents the shapes |
| Rendering | Three.js, vertex colours, unlit materials, a 288 px internal height scaled with `image-rendering: pixelated` | The PS1/Saturn look is cheaper than realism and fits the brief |
| Audio | Web Audio API, no libraries | Filter sweeps, Doppler and beat-synced delay are all native nodes |
| Bundler | Vite | Instant dev server, one-command production build |
| Tests | `node --test` | The sim has no browser dependencies, so the built-in runner is enough |
| Lint | ESLint 9 flat config | Includes a `max-lines` warning that enforces the file-size rule |

## Why the sim is "track space"

Ships don't live in world coordinates. They live in `(s, x, y)`: distance along the track, lateral offset, and world height. The track answers "what is the surface at (s, x)?" and everything else (steering, walls, jumps, pickups) is simple arithmetic on those three numbers. The renderer converts to world space once per frame with `Track.worldPos`. See [Simulation](simulation.md).
