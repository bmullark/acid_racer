# CLAUDE.md

## What this is
Acid Racer: a browser track builder and anti-gravity racing game where the soundtrack is part of the race. You build a track against a song (your own tracks, imported from Ableton) and the music reacts to how you race. Vanilla JavaScript ES modules + Three.js + Web Audio, built with Vite. No framework, no runtime dependencies besides Three.js (the server adds `ws` and `better-sqlite3`, never imported by the game).

Full documentation: [`docs/README.md`](docs/README.md) · why it is built this way: [`docs/decisions/`](docs/decisions/README.md) · what is next: [`docs/roadmap.md`](docs/roadmap.md)

---

## Hard rules - never violate

- **Constants:** every tuning number shared between modules lives in `src/sim/constants.js`. Never repeat a magic number in two files.
- **Piece, zone and item catalogues:** `src/sim/pieces.js` and `src/sim/zones.js` only. UI, renderer, audio and tools read them; nobody keeps a parallel list.
- **Colours:** three.js colours from `src/gfx/palette.js`; DOM colours from CSS variables in `src/styles/tokens.css`. Never a hex/rgb literal in a component or a stylesheet other than the two token files. (The timeline canvas keeps one `COLOR` table at the top of `ui/timeline.js`.)
- **The sim is pure:** nothing under `src/sim/` touches the DOM, three.js, Web Audio or `window`. It must run under `node --test`. The renderer and audio read sim state; they never change it.
- **One context, no prop-drilling:** modules receive the single `app` object (`src/app/context.js`: `world`, `audio`, `project`, `editor`, `race`) or one narrow collaborator. Never pass a pile of values and setters down as arguments.
- **Component size & composition:** no file over ~300 lines (ESLint warns; treat ~500+ as a defect). Build bottom-up: small single-purpose modules, composed into a class that orchestrates them. When you touch a file near the cap, split it as part of the change rather than adding to it.
- **Time is beats:** pieces are multiples of `BEAT_UNITS` and the sim runs in beat time (`dt * bpm / 120`). A beat of the song is `UNITS_PER_BEAT` of track (`BEAT_UNITS × RACE_PACE`: racing pace, not cruise); convert through `src/sim/tempo.js`. Anything that is "when in the song" is expressed in beats, never seconds-at-a-fixed-tempo.
- **Audio params are smoothed:** reactive audio changes go through `ReactiveMix` (`smooth()`), never straight onto an `AudioParam` from gameplay code. One-shots go through `SoundEffects`.
- **Every non-tweak change:** must pass `npm run check` (lint + tests + build), include tests for sim/tool logic, and update the relevant `docs/` file.
- **Songs are the user's music:** audio files under `public/songs/` are gitignored. Never commit them. `song.json` (cues, layout) can be committed.
- **Append-only tables:** `PIECES`, `ZONES`, `ITEMS`, `THEMES`, `WEAPONS` define the share-code format (and `CHARACTERS` ids travel in challenge links: append only). Add at the end only; never reorder or delete.
- **Determinism in `sim/`:** no `Math.random`, `Date.now` or `performance.now`, no frame-rate dependence (replays and online verification rely on it).
- **Record decisions:** a choice a reader would ask "why?" about gets a record in `docs/decisions/`; plans go in `docs/roadmap.md`.
- **Never push or merge to `main`.** Work on a feature branch and push that; open a PR and let a human merge.

---

## Canonical file locations

| What | Where |
|---|---|
| Tuning constants (STEP, V0, BEAT_UNITS, RACE_PACE, THROTTLE, AI boost, gravity, hop, walls...) | `src/sim/constants.js` |
| Piece catalogue / music zones / items | `src/sim/pieces.js` · `src/sim/zones.js` |
| Track surface model | `src/sim/track.js` (class) + `crossSection.js`, `trackPickups.js` |
| Ship physics | `src/sim/ship.js` (+ `tricks.js`, `shipInteractions.js`, `loop.js`) |
| Weapons | `src/sim/weapons.js` (data) · `weaponSystem.js` (rules) · `orbShot.js` (the straight orb shot) · `src/race/weaponEvents.js` (presentation) |
| Themes / worlds | `src/gfx/themes.js` (+ `palette.js` `applyTheme`) · `src/ui/worldPanel.js` |
| Characters (racers, stats, orb affinities) | `src/sim/characters.js` |
| Menu / courses / league / challenge links | `src/ui/menu/` · `src/race/course.js` · `src/race/league.js` · `src/app/raceFlow.js` · `src/share/challenge.js` |
| Share codes | `src/share/trackCodec.js` |
| Surf lines (orbs along the banks) / craft attitude, air lean | `src/sim/surfLine.js` · `src/sim/attitude.js` (+ `src/gfx/barrierGlow.js`) |
| Pills and pints on the shipped tracks | `tools/lib/songItems.mjs` |
| Rhythm layer | `src/sim/rhythm.js` (spawner) · `src/race/rhythmTracker.js` · `src/gfx/rhythmScenery.js` · `fenceMesh.js` (hurdles) · `src/sim/fence.js` + `src/gfx/gapMesh.js` (the gap behind one) |
| Pills (portals) | `WARPS` in `src/sim/constants.js` · `src/gfx/portalMeshes.js` · `PILL_SHOUT` in `src/race/playerEvents.js` |
| Flying into a loop | `src/sim/loopEntry.js` |
| Song import (tracks, roles, events, sections, generator, timing, release edits, boost sample, radio entry points) | `tools/import-song.mjs` + `tools/lib/{tracks,roles,events,sections,generateFromEvents,align,sample,entryPoints}.mjs` · whole catalogue: `tools/import-catalogue.sh` |
| Race API | `server/api.js` · `validate.js` · `store.js` · `dev.mjs` (`npm run server`) |
| Rate limits / Node HTTP adapter | `server/rateLimit.js` (the numbers) · `client.js` (whose address) · `httpHandler.js` |
| Database | `server/sqliteStore.js` (schema + migrations) · `openStore.js` (DATA_DIR, legacy import) · `npm run admin` (`admin.mjs`, `adminCommands.js`) |
| Accounts / admin-edited default tracks | `server/accounts.js` · `passwords.js` · `accountRoutes.js` · `defaultTracks.js` · `src/net/account.js` · `src/app/defaultTracks.js` · `src/ui/menu/accountScreen.js` |
| Live rooms | `server/room.js` (rules, pure) · `server/wsServer.mjs` (sockets) · `server/lobbies.js` (remembered codes, so links can be reused) · `src/net/` (protocol, clock, snapshots, session) · `src/race/onlineRace.js` |
| Visitor numbers (no cookies, no stored IPs) | `server/analytics.js` · `src/net/visit.js` · `src/ui/menu/{statsScreen,privacyScreen}.js` (keep the privacy page true to what is collected) |
| Drift / pump | `src/sim/drift.js` (spray: `src/race/driftSpray.js`, `src/gfx/spray.js`) · `src/sim/pump.js` |
| AI drivers / ship collisions | `src/sim/aiDriver.js` · `src/sim/collisions.js` |
| App context, mode switch | `src/app/context.js` |
| Song library, file loading, toolbar bindings | `src/app/songLibrary.js` · `songControls.js` · `projectControls.js` |
| Project model (pieces, undo, autosave, JSON) | `src/project.js` · starter layout `src/starterTrack.js` |
| three.js scene | `src/gfx/world.js` (composes `trackMesh`, `decoration`, `wormhole`, `pickupMeshes`, `sky`...) |
| Race loop | `src/race/race.js` (composes `playerInput`, `cameraRig`, `hud`, `effects`, `playerEvents`...) |
| Builder UI | `src/ui/editor.js` (composes `orbitCamera`, `piecePalette`, `inspector`, `timeline`, `hotkeys`) |
| Builder on phones | `src/ui/compact.js` (when) · `builderDock.js` (tools, tabs, ☰) · `pointerGestures.js` · `src/styles/builder-compact.css` |
| Audio | `src/audio/engine.js` (facade) · `graph.js` · `reactiveMix.js` · `soundEffects.js` · `analysis.js` · `demo.js` |
| Styles | `src/styles/` (`tokens.css` first, `small-screens.css` last: the menu on phones) |
| Song import tool | `tools/import-song.mjs` + `tools/lib/` · hand-built tracks `tools/layouts/<id>.mjs` |
| Song library data | `public/songs/index.json` + `public/songs/<id>/song.json` |
| Tests | `test/*.test.mjs` (Node's built-in runner) |

---

## Commands

```bash
npm install
npm run dev            # http://localhost:5173
npm run check          # lint + tests + production build (run before every commit)
npm run lint
npm test
npm run import-song -- --als <set.als> --audio <mix.mp3> --id <slug> --cue drink=<clipName> ...
```

---

## Architecture (terse)

`Project` (pieces + zones + items) -> `Track` (sampled surface every 2 units) -> read by `Ship` (sim), `World` (render), `Race`/`Editor` (modes). The song gives `bpm`, `offset`, `cues`; `AudioEngine` plays it and `ReactiveMix` bends filters from race state. One beat of the song = 15.5 track units (`UNITS_PER_BEAT`), the distance covered racing with the throttle held and boosting, so a race lasts about as long as its song (the song pull in `sim/tempo.js` catches up a racer who falls behind).

Zones (`none | tunnel | echo | worm | hype`) are per-piece music treatments. `worm` is also a closed shader tube and a cockpit camera.

---

## What NOT to do (without being asked)

- Rename or restructure files beyond scope
- Add handling for impossible error cases
- Create helpers for one-off operations
- Add comments that explain what the code does (name things well; comment the *why*)
- Add a framework or a runtime dependency
- Commit audio files
- Push to any remote

---

## Prompt context block (paste at session start)

```
Acid Racer: vanilla JS + Three.js + Web Audio, Vite. Layers: sim (pure, no DOM) -> gfx/audio/race/ui read it. Rules: constants in src/sim/constants.js · catalogues in sim/pieces.js + sim/zones.js · colours via gfx/palette.js + styles/tokens.css · pass the single `app` context, never prop-drill · files <~300 lines, small composable modules · time is beats (BEAT_UNITS=10, a song beat = UNITS_PER_BEAT of track) · audio via ReactiveMix/SoundEffects · every change needs `npm run check` + tests (sim/tools) + docs · never commit audio, never push to main.
```
