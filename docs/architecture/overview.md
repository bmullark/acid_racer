# Architecture overview

The whole thing in ten minutes. If you only remember one line, make it this one: the rules of the race live in `src/sim/`, and everything else is there to draw them, play them or send them somewhere.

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

The rule that keeps it all from turning into a plate of spaghetti: **dependencies point downward.** `sim` imports nothing from the other layers (only `util`). `gfx`, `audio`, `race` and `ui` read sim state and never mutate it from outside a ship's own `step()`. `app` is the only place that knows about all of them.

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
| `src/sim/` | Track surface model, ship physics, tricks, AI, collisions, loops, weapons, all tuning constants | `constants.js`, `track.js`, `ship.js`, `loop.js`, `weapons.js`, `weaponSystem.js`, `aiDriver.js`, `pieces.js`, `zones.js` |
| `src/audio/` | Song loading and analysis, the Web Audio graph, reactive mix, one-shot effects, demo synth | `engine.js`, `graph.js`, `reactiveMix.js`, `soundEffects.js`, `analysis.js`, `demo.js` |
| `src/gfx/` | Everything three.js: scene, track meshes, scenery, pickups, portals, smoke, wormhole and warp-tunnel shader, ships, sky, themes | `world.js` composes the rest |
| `src/race/` | The race state machine and its collaborators | `race.js`, `playerInput.js`, `cameraRig.js`, `hud.js`, `playerEvents.js`, `weaponEvents.js`, `effects.js` |
| `src/ui/` | The builder, the menu and the touch controls | `editor.js`, `menu/menu.js` and `touchControls.js` compose the rest |
| `src/net/` | Accounts, live rooms, presence and visitor numbers, from the browser's side | `protocol.js`, `session.js`, `account.js`, `visit.js` |
| `src/share/` | Share codes: a whole race as a URL-safe string | `trackCodec.js` |
| `server/` | The race API, accounts, live rooms, visitor numbers and storage | `api.js`, `room.js`, `wsServer.mjs`, `sqliteStore.js`, `dev.mjs` |
| `src/app/` | The shared context, mode switching, toolbar wiring, song library | `context.js` |
| `src/util/` | Math, formatting, DOM helpers | |
| `src/styles/` | CSS split by concern; `tokens.css` holds every colour | |
| `tools/` | Node CLI: import an Ableton project as a song | `import-song.mjs`, `lib/` |
| `public/songs/` | The song library (audio gitignored) | `index.json`, `<id>/song.json` |
| `test/` | Node test runner suites for the sim, layouts, tools-adjacent logic | `*.test.mjs` |

## Three entry points, one simulation

```
browser game (src/)   ──┐
share codes (src/share) ├──►  src/sim/  (pure rules: Track, Ship, WeaponSystem)  ◄── tests (Node)
race API (server/)    ──┘                                                       ◄── future: replay verification
```

The browser draws and plays sound; the server validates races by rebuilding the `Track` and, later, by re-simulating recorded runs. Both rely on `src/sim/` having no DOM, no randomness and no wall-clock dependence ([004](../decisions/004-pure-sim-layering.md), [016](../decisions/016-multiplayer-model.md)).

## Technology choices

| Concern | Choice | Why |
|---|---|---|
| Language | JavaScript ES modules | No build-time type system needed for a project this size; JSDoc documents the shapes |
| Rendering | Three.js, vertex colours, unlit materials, a 288 px internal height scaled with `image-rendering: pixelated` | The PS1/Saturn look is cheaper than realism and fits the brief |
| Audio | Web Audio API, no libraries | Filter sweeps, Doppler and beat-synced delay are all native nodes |
| Bundler | Vite | Instant dev server, one-command production build |
| Tests | `node --test` | The sim has no browser dependencies, so the built-in runner is enough |
| Lint | ESLint 9 flat config | Includes a `max-lines` warning that enforces the file-size rule |

See also: [Decision records](../decisions/README.md) for why each of these was chosen, and the [Roadmap](../roadmap.md).

## Why the sim is "track space"

Ships don't live in world coordinates. They live in `(s, x, y)`: distance along the track, lateral offset, and world height. The track answers "what is the surface at (s, x)?" and everything else (steering, walls, jumps, pickups) is simple arithmetic on those three numbers. The renderer converts to world space once per frame with `Track.worldPos`. See [Simulation](simulation.md).
