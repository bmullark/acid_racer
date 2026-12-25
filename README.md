# Acid Racer

A racing game where the soundtrack is part of the race. You build a track against a tune, bar by bar, then race it at silly speeds while the music reacts to how you drive. Think Wipeout and SSX Tricky, raised on pints and trad samples.

**Play it: [acidracer.ie](https://acidracer.ie)**. It's free, there's nothing to install, and it works on your phone.

It's plain JavaScript, Three.js and Web Audio, built with Vite. There's no framework, and it hasn't been missed.

```bash
npm install
npm run dev            # the game, on http://localhost:5173
npm run server         # race API and live rooms, on :8787
npm run check          # lint + tests + production build
```

> **The songs aren't in the repo.** The code is open source; the music isn't ([why](docs/decisions/032-music-licence.md)). On a fresh clone the library tracks won't load, but the builder works away with its built-in acid loop, or with any mp3 you drop on the page. To hear the real thing, play the live site.

## What's in it

- **A track builder.** Twenty-six pieces, from plain straights to loops, corkscrews and a pump track. Every one is a whole number of beats long, so the timeline shows you exactly which part of the song each piece covers.
- **Music that races with you.** Leave the ground and the mix goes underwater. Hit a wall and the filter dives. Rivals go past with a proper Doppler. In a wormhole, the filter opens as you reach the way out.
- **A road that plays the song.** Tunes imported from Ableton bring their arrangement with them: green orbs on the hats, magenta pads on the snare, blue gems on the melody, orange orbs on the bass. Each one reaches you as its note sounds.
- **Live racing.** Open a private lobby and send the link, or chance your arm against strangers in the public one. Private links keep working, so Friday's lobby is still there the Friday after.
- **Five racers, leagues, weapons and portals.** Pints charge the weapon. In *the legend*, the John B Keane track, you get one each time the man himself says "drink", and the boost is cut off when he says "in moderation".
- **Sharing.** A whole track fits in a link, with no server involved. So does a challenge to beat your time.

## Controls

| | Racing | Building |
|---|---|---|
| Arrows | Steer, throttle, brake | Select a piece |
| `Space` | Hop, then again in the air to spin | Preview the song |
| `Shift` | Drift, and let go for a boost | |
| `F` | Orb shot (`F` + Down: rear weapon) | See the whole track |
| `1`-`0`, `[ ]`, `Del` | | Add, move, remove |
| `Esc` | Leave the race | |

On a phone, your left thumb steers and your right thumb does the damage.

## How it's put together

```
src/
  sim/     the rules: track, ship, AI, weapons. Pure functions and classes, no browser
  gfx/     everything Three.js
  audio/   the Web Audio graph, the reactive mix, effects, song analysis
  race/    the race loop and what hangs off it: input, camera, HUD, online
  ui/      the builder, the menu, touch controls
  net/     client side of accounts, rooms and visitor numbers
  app/     the shared context and the wiring
server/    race API and live rooms (Node, ws, SQLite)
tools/     the Ableton importer and the track generator
test/      Node's own test runner
docs/      the long version
```

A few decisions worth a look if you're reading the code:

- **[The simulation is pure](docs/decisions/004-pure-sim-layering.md).** Nothing in `src/sim/` knows the browser exists, so the tests and the server run the very same physics as the game.
- **[Ships live in track space](docs/decisions/002-track-space-simulation.md)**, not world space: how far along, how far across, how high. It makes steering, walls and netcode simple sums.
- **[Time is measured in beats](docs/decisions/003-beat-time.md).** It's how a race stays in step with a song at any tempo.
- **[Room rules know nothing about sockets](docs/decisions/029-transport-independent-rooms.md)**, so an eight-player race can be tested without opening a connection.

Start with the [architecture overview](docs/architecture/overview.md). Everything else is indexed in [`docs/`](docs/README.md), including [a record of every decision](docs/decisions/README.md) and what was turned down along the way.

## Racing to your own music

Drop an mp3 on the builder and it works out the tempo and the drops for you. If you have the Ableton project, the importer does a far better job:

```bash
npm run import-song -- --als "My Set.als" --audio "my-tune.mp3" --id my-tune --name "My Tune"
```

The full story is in [Adding a song](docs/guides/adding-a-song.md).

## Licence

The code is [MIT](LICENSE), so work away. The music is all rights reserved: listen all you like, but have a read of [MUSIC-LICENSE.md](MUSIC-LICENSE.md) before doing anything else with it. The typeface is [VT323](public/fonts/OFL.txt), under the SIL Open Font License.
