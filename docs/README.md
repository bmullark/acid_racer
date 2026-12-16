# Acid Racer - Documentation

Acid Racer is a browser track builder and anti-gravity racer in the spirit of Wipeout and SSX Tricky, where the soundtrack is part of the race. You lay track against a song the way you'd build a Tony Hawk park; in the race the music reacts to speed, air time, boosts, crashes, wall rides, rivals and the zone you're in.

---

## Contents

### Start here
| Document | Description |
|---|---|
| [Decision records](decisions/README.md) | Why it is built this way: 29 numbered decisions with context and alternatives |
| [Roadmap](roadmap.md) | Current state, known limitations, what is next, open questions |
| [Changelog](CHANGELOG.md) | What changed, branch by branch |

### Architecture
How the code is organised and why.

| Document | Description |
|---|---|
| [Overview](architecture/overview.md) | Layers, data flow, module map, technology choices |
| [Simulation](architecture/simulation.md) | The track model, ship physics, tempo sync, jumps, walls, pickups, AI |
| [Audio](architecture/audio.md) | Node graph, the reactive mix, sound effects, song cues and transport |
| [Rendering](architecture/rendering.md) | Scene composition, low-res look, wormhole shader, cameras, palette |
| [Data formats](architecture/data-formats.md) | Project JSON, `song.json`, the song library index, share codes |
| [Online](architecture/online.md) | Hosting, sharing, leaderboards and multiplayer: the plan |

### Features
What the game does and how each piece works.

| Document | Description |
|---|---|
| [Track builder](features/track-builder.md) | Palette, inspector, timeline, hotkeys, autosave, import/export |
| [Racing](features/racing.md) | Controls, hop and tricks, boosts, wall rides, rivals, results |
| [Music zones](features/music-zones.md) | Tunnel, echo, riser and wormhole: what each does to the music |
| [Pints & song cues](features/pints-and-cues.md) | Collectables driven by samples in your song, and the "in moderation" cut-off |
| [Wormhole](features/wormhole.md) | The closed light tube and the cockpit camera |
| [Rhythm layer](features/rhythm.md) | Taps on the snare, notes on the melody, scenery on the hats and bass; the soft boost sound |
| [Menu, characters, leagues, challenges](features/menu-and-leagues.md) | The landing menu, five racers and their orb affinities, leagues, challenge links |
| [Generated tracks](features/generated-tracks.md) | How a track is built from a song's arrangement; the catalogue |
| [Online head-to-head](features/online-racing.md) | Rooms, lobby, invite links, the shared countdown, how it stays smooth |
| [Drift and pump](features/drift-and-pump.md) | The turning craft, CTR-style drift boost, the pump track |
| [Terrain](features/terrain.md) | Steep climbs, long banked sweeps and vertical loops |
| [Worlds](features/worlds.md) | Theme presets and colour overrides |
| [Weapons](features/weapons.md) | Pints charge a weapon; the exhaust, slick and shockwave |
| [Portals](features/portals.md) | Ghost / tablet portals that throw you into the next wormhole |

### Development
Working on the codebase.

| Document | Description |
|---|---|
| [Standards & conventions](development/standards.md) | Code rules, file size, naming, git workflow |
| [Testing](development/testing.md) | Unit tests, the browser smoke checklist, the `window.__acid` hook |

### Guides
Step-by-step playbooks.

| Document | Description |
|---|---|
| [Adding a song](guides/adding-a-song.md) | Import an Ableton project with cues and a track |
| [Hand-building a layout](guides/hand-building-a-layout.md) | Lay a track against a song's sections, beat by beat |
| [Adding a piece](guides/adding-a-piece.md) | A new track piece end to end |
| [Adding a music zone](guides/adding-a-music-zone.md) | A new audio treatment end to end |
| [Adding a weapon](guides/adding-a-weapon.md) | A new table entry, or a new kind of effect |
| [Adding a theme](guides/adding-a-theme.md) | A new world preset |
