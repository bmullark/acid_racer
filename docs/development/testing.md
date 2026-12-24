# Testing

If it's a rule, it has a test. If it's a picture or a sound, you have to look at it or listen to it, and there's a checklist for that below.

```bash
npm run check     # lint + unit tests + production build
npm test          # unit tests only (node --test test/*.test.mjs)
npm run lint
```

## Unit tests (`test/`)

Node's built-in runner; no browser needed because `src/sim/` is pure.

| File | Covers |
|---|---|
| `track.test.mjs` | Length, surface continuity, jump net rise and gap/ramp flags, corner walls on the outside only, wall pads and orb trails, pickup ordering, pints from cues |
| `ship.test.mjs` | AI finishes at 90/120/160 BPM with no falls; centred driving clears jumps; braking into a jump no longer loops respawns; hop clears a box (and not hopping crashes); trick landings boost; pints are player-only; respawn never lands on a jump |
| `layouts.test.mjs` | Every shipped track: known pieces, zones and items, the right length for its song, never crosses itself |
| `builderView.test.mjs` | The timeline's window (scroll, zoom, reveal), pinch maths, the camera that fits a whole track |
| `util.test.mjs` | Tempo conversion, formatting, math helpers, the seeded RNG |
| `helpers.mjs` | `runShip()` drives a ship over a track and counts events |

### Writing sim tests

```js
const T = new Track(pieces('straight', 'jump', 'straight'));
const r = runShip(T, () => ({ steer: 0, speedMul: 0.4, trick: false }));
assert.equal(r.respawn, 0);
```

Run at several tempos where tempo could matter (`runShip(track, drive, { bpm: 160 })`). A tempo-dependent bug is a sync bug.

When you add a layout under `tools/layouts/`, copy `layouts.test.mjs`'s checks for it.

## Browser smoke checklist

Rendering and audio aren't unit tested (brittle, and they need a GPU/audio device). Before merging a change that touches them:

1. `npm run dev`, load the page: no console errors, the loading screen clears in a few seconds.
2. Pick a library song: pieces, timeline cues and the pint count appear; the track is as long as the song.
3. Select pieces from the palette, timeline and the 3D view; undo/redo; export and re-import.
4. Race: countdown on the beat, music starts on GO, rivals move, HUD updates, finish shows results, `R` retries only from the results card (not mid-race), `Esc` exits. Tap `F` with orbs: a bolt flies straight; `F` + Down with 3 pints: the rear weapon.
5. The menu on a phone: in the browser's device mode, open each screen at 375 x 667 and 667 x 375. Nothing should be cut off at the side or the top. Then the builder: add, select, undo and delete a piece, scroll and pinch the timeline, FIT, and each tab.
6. Exercise what you changed: a jump (and a hop), a wall ride, a corner wall, a pint, a wormhole (cockpit view, filter sweep opening at the exit).

## The `window.__acid` hook

The app context is exposed for scripted checks:

```js
const a = window.__acid;
a.project.pieces.length
a.audio.v.cut                  // current low-pass cutoff
a.race.player.s                // player's distance along the track
await a.loadLibrarySong('john-b-keane', { applyLayout: true });
a.setMode('race');
```

Headless Chrome with `puppeteer-core` works well: launch with `--use-angle=swiftshader --enable-unsafe-swiftshader --autoplay-policy=no-user-gesture-required`, teleport the player (`race.player.s = ...`), hold `ArrowUp`, then read state or take screenshots. This is how the wormhole, pints and corner walls were verified.

## Lint

`eslint.config.js` (flat config): `eslint:recommended`, a `max-lines` warning at 300 for `src/`, and `no-console` (except `warn`/`error`). Warnings are not ignored: fix or justify them in review.

## Newer suites

`terrain.test.mjs` (loops, steeps, sweeps), `gameplay.test.mjs` (weapons, portals/warp, themes), `share.test.mjs` (share codes and the append-only id tables), `server.test.mjs` (the race API against `MemoryStore`), `room.test.mjs` and `netServer.test.mjs` (room rules, then real sockets), `lobbies.test.mjs` (reusable links), `analytics.test.mjs` (visitor numbers, and what must never be stored).
