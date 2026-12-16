# Acid Racer

A browser track builder and anti-gravity racer in the spirit of **Wipeout** and **SSX Tricky**, where the soundtrack is part of the race. Lay track against a song the way you'd build a Tony Hawk park, then race it while the music reacts to everything you do.

Vanilla JavaScript + Three.js + Web Audio, built with Vite. A 90s look (240-480 px render, flat colours, scanlines), floaty physics, and no framework.

```bash
npm install
npm run dev            # http://localhost:5173
npm run check          # lint + tests + production build
npm run server         # race API and live rooms on :8787 (see docs/architecture/online.md)
```

## What it does

- **Track builder.** Eighteen pieces (straights, 45/90 corners, hills, steep climbs, long banked sweeps, vertical loops, jumps, boosters, wall rides, gauntlets) laid end to end. Every piece is a whole number of beats, so the timeline shows exactly which part of the song each covers. Undo/redo, autosave, JSON export/import.
- **Music that races with you.** Air time muffles the mix, boosts thin it into a riser, crashes dive the filter, wall rides sweep a resonant filter in time with the tempo, rivals add Doppler'd engines and a rising tension tone.
- **Music zones** per piece: tunnel (muffled), echo canyon (beat-synced delay), hype riser, and **wormhole**, a closed light tube you drive in cockpit view while the filter sweeps open toward the exit.
- **Your own songs.** Import an Ableton project: tempo and cue positions come out of the `.als`. In the John B Keane track, every time the song says "drink" a **pint of Guinness** floats on the track; grab it for a boost and the song's own sample, until the song says "in moderation".
- **Race a friend live.** RACE A FRIEND opens a room; send the invite link; head to head on the same track and song with a shared countdown (`npm run server` runs the room server).
- **Drift and pump.** Hold Shift while steering to slide and charge a three-tier boost; on pump tracks, press Space on each crest.
- **A menu, five racers and leagues.** Start at RACE / BUILD TRACK; race any of the six tracks or a whole league as Paddy Lotsy, Viper Higgins, Gerry Hannon, John B Keane or Performative Pat, each with their own stats and favourite orbs; send a friend a challenge link with your time.
- **The road plays the song.** For songs imported with their instrument tracks, green orbs follow the hats (a shuffle that makes you weave around cones), magenta pads the snare (with a hurdle to hop now and then), blue gems the melody, big orange orbs the bass, and the road flares on the kick: all timed to land as you drive over them. Tracks for six songs are built from their arrangements, and boosts use a slice of the song's own sample.
- **Worlds.** Five looks (acid, ice, inferno, toxic, mono) plus four colour pickers, saved with the track.
- **Weapons.** Pints charge a weapon (the black-smoke pint exhaust, an oil slick or a shockwave; type and cost are per race). `F` fires it; whoever's hit is smoked out.
- **Portals.** Place a ghost or a pill-shaped tablet; hit it for a 2.5 s invincible warp burst through a wormhole tunnel (Crash Team Racing mask style). They're small and off-centre, so you have to aim.
- **Share.** The SHARE button copies a link that contains the whole race. Hosting and multiplayer plans are in [docs/architecture/online.md](docs/architecture/online.md); the test deployment is described in [docs/deployment.md](docs/deployment.md).
- **Racing.** Banked corners with an outside wall (bobsleigh), wall boost pads, orb trails, a **hop**, trick spins, three AI rivals that rubber-band.

## Controls

`←→` steer · `↑↓` throttle / brake · `Space` hop · `Space` again or `Shift` in the air to spin · `Shift` drift · `F` fire weapon · `R` restart · `Esc` builder.
Builder: `1-0` add piece · `←→` select · `[ ]` move · `Del` remove · `⌘Z` undo · `F` fit view · `Space` preview · `Enter` race.

## Your own music

```bash
npm run import-song -- \
  --als "~/Documents/tunes/John_B_Keane Project/Acid_1.als" \
  --audio "~/Documents/tunes/ah sure another john b keane.mp3" \
  --id john-b-keane --name "John B Keane" \
  --cue drink=johnbkeandrink --cue moderation=johnbkeaninmoderation
```

Pick it from **LIBRARY**. Audio is gitignored; `song.json` (cues and track) is not. See [Adding a song](docs/guides/adding-a-song.md). You can also drop any mp3/wav on the page: tempo and drops are detected automatically.

## How it's organised

```
src/
  sim/     pure logic: Track, Ship, AI, constants (no DOM, runs in Node)
  gfx/     three.js: world composes track meshes, wormhole shader, pickups, sky, ships
  audio/   engine facade, Web Audio graph, reactive mix, sound effects, analysis, demo
  race/    race loop and its collaborators: input, camera, HUD, events, rivals
  ui/      builder: editor composes orbit camera, palette, inspector, timeline, hotkeys
  app/     the shared context, mode switch, toolbar wiring, song library
  util/    math, formatting, DOM helpers
  styles/  tokens.css (every colour) + base / builder / hud
tools/     song importer (+ lib/) and hand-built track layouts
public/songs/   the song library
test/      Node test runner suites for the sim, layouts and utilities
docs/      full documentation
```

Dependencies point downward and the sim never touches the DOM. Files stay under ~300 lines; each one does one thing. Start with the [architecture overview](docs/architecture/overview.md).

## Documentation

Everything is indexed in [`docs/README.md`](docs/README.md): architecture (simulation, audio, rendering, data formats), features (builder, racing, music zones, pints and cues, wormhole), development standards and testing, and step-by-step guides (adding a song, hand-building a layout, adding a piece, adding a music zone).

Contributing rules and the conventions this project follows are in [`CLAUDE.md`](CLAUDE.md) and [`docs/development/standards.md`](docs/development/standards.md).
