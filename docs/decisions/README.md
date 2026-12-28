# Decision Records

One file for each decision that somebody might later ask "why in the name of God?" about. Each one covers the situation, what we decided, what came of it, and what we turned down.

Records aren't rewritten when we change our minds. The old one stays, marked as superseded, with a pointer to its replacement. Being wrong in public is part of the exercise.

To add one, copy the shape of any record here, give it the next number, and add a row below.

| # | Decision | Status |
|---|---|---|
| [001](001-vanilla-stack.md) | Vanilla JavaScript, Three.js and Web Audio on Vite | Accepted |
| [002](002-track-space-simulation.md) | Ships live in track space (s, x, y) | Accepted |
| [003](003-beat-time.md) | Time is beats: 10 track units per beat, piece lengths in whole beats (the song's pace along the track: [034](034-race-pace.md)) | Accepted |
| [004](004-pure-sim-layering.md) | A pure `sim/` layer; dependencies point downward | Accepted |
| [005](005-songs-from-ableton.md) | Songs come from Ableton projects; audio is never committed | Accepted |
| [006](006-layout-generation.md) | Tracks are hand-built per song, with a generator as a fallback | Accepted |
| [007](007-pints-and-cues.md) | Pints are song cues: a drink sample places a pint, "in moderation" ends the boost | Accepted |
| [008](008-reactive-audio.md) | Gameplay drives the music through one smoothed mix object | Accepted |
| [009](009-loops-via-road-normal.md) | Loops: a per-sample road normal and a drift, not a new coordinate system | Accepted |
| [010](010-wormhole.md) | The wormhole is a closed light tube plus a cockpit camera, with a filter sweep | Accepted |
| [011](011-live-theme-palette.md) | Themes rewrite a live palette; track meshes rebuild | Accepted |
| [012](012-weapons.md) | Weapons are data; pints charge them; the exhaust is black smoke | Accepted |
| [013](013-portal-warp.md) | Portals are a small, aimed pickup that starts an invincible warp burst | Accepted (supersedes the first design) |
| [014](014-share-codes.md) | Races travel as a compact binary share code in the URL hash | Accepted |
| [015](015-hosting-and-race-api.md) | Static hosting for the game; a web-standard race API; audio never hosted | Accepted (API started) |
| [016](016-multiplayer-model.md) | Live multiplayer: client-authoritative own ship, interpolated others, replay-verified results | Accepted (replays not built) |
| [017](017-workflow.md) | Feature branches, `npm run check`, tests and docs with every change | Accepted |
| [018](018-rhythm-spawner.md) | The rhythm layer spawns objects ahead of the player, timed to the song | Accepted |
| [019](019-timing-alignment.md) | Measure the beat-grid offset and tempo drift from the mix | Accepted |
| [020](020-events-from-ableton.md) | Instrument events come from every track of the .als, classified by role | Accepted |
| [021](021-generated-layouts.md) | Tracks for the catalogue are generated from the arrangement, hand-built only where it matters | Accepted |
| [022](022-soft-boost-sample.md) | The boost is a soft slice of the artist's own sample, on the beat grid | Accepted |
| [023](023-menu-and-courses.md) | A menu, and races run on Courses rather than on the builder's project | Accepted |
| [024](024-characters-as-data.md) | Racers are data: stats and per-orb affinities | Accepted |
| [025](025-element-orbs.md) | Each instrument gets its own orb, hurdle or cone, spaced out and tied to the song | Accepted |
| [026](026-challenge-links.md) | A challenge link carries a track and a time to beat; live rooms wait for a server | Accepted (live racing not built) |
| [027](027-turning-drift-pump.md) | The craft's nose follows its motion; drift charges a boost; a pump track rewards timing | Accepted |
| [028](028-live-rooms.md) | Live rooms: each client simulates its own ship, the room relays and keeps the clock | Accepted |
| [029](029-transport-independent-rooms.md) | Room rules are pure; the WebSocket server is a thin adapter | Accepted |
| [030](030-hetzner-test-deployment.md) | Test deployment on the existing Hetzner box, behind basic auth | Accepted |
| [031](031-calmer-tracks-orb-shots-craft.md) | Producer-style track generation, thinned orbs, the orb shot, five craft designs | Accepted |
| [032](032-music-licence.md) | Code is MIT; the music is all rights reserved with a free-listening permission and an AI/TDM opt-out | Accepted |
| [033](033-menu-radio.md) | The menu radio plays through its own `<audio>` element, not the AudioEngine | Accepted |
| [034](034-race-pace.md) | Songs are laid along the track at race pace (throttle + boosting), not cruise pace; the AI throttles and boosts too | Accepted |
| [035](035-accounts.md) | Accounts on the race server (PBKDF2, hashed session tokens in their own header); admins named in server config; admins edit the default tracks | Accepted |
| [036](036-straight-orb-shots.md) | One orb, one straight shot on F; F + back is the rear weapon; three hits stall; R only retries from the results | Accepted |
| [037](037-sqlite-database.md) | SQLite (better-sqlite3) outside the app folder for users, races and default tracks; admin is a database flag set with `npm run admin` | Accepted |
| [038](038-two-thumb-touch.md) | Touch: a floating left-thumb stick steers (analog) and brakes, the right thumb has the actions, the throttle is held for you | Accepted |
| [039](039-open-site-accounts-for-saving.md) | The site is open to everyone (no basic auth); an account is only for saving and sharing tracks; separate LOG IN and SIGN UP forms | Accepted |
| [040](040-mix-decides-the-drums.md) | `--fit-drums`: when a set and its bounce disagree about the kick and bass, the bounce's low end wins (John B Keane); private rooms race leagues and change track between races | Accepted |
| [041](041-corkscrews-and-hairpins.md) | Corkscrews: a barrel roll (the road's sideways axis rolls round a helix) and a turning one (a loop with a 90 degree turn); the generator cycles loop, corkscrew, turning corkscrew and lays hairpins (two sharps the same way) and switchbacks | Accepted |
| [042](042-song-sync.md) | Race in step with the song: `RACE_PACE` 1.55, a song pull for racers who fall behind, the finish line on the outro (and a crossfade to it for early finishers), road between launches | Accepted |
| [043](043-reusable-lobbies.md) | A private lobby's code and track are remembered, so its link works after everyone has left or the server restarts | Accepted |
| [044](044-cookieless-analytics.md) | Visitor numbers on our own server with no cookies and no stored IP addresses; the font is self-hosted for the same reason | Accepted |
| [045](045-rate-limits.md) | Rate limits per address, in memory, in the server we have; wrong passwords lock out the guesser and not the name; publishing races is off until it is used | Accepted |
| [046](046-compact-builder.md) | The builder on phones is the desktop's panels in a compact layout, not a second builder; one drawer at a time, and the 3D canvas is cut to the space left | Accepted |
| [047](047-surf-flow.md) | Tracks are for surfing the banks: orb lines instead of clusters, no cones, fences that leave the bank open, loops that keep your speed | Accepted |
| [048](048-real-gaps-smashing-pills.md) | The hole behind a fence is cut out of the road but forgives; boost smashes fences and blocks; flying into a loop is a swoop; one orb shape; three pills of different strength | Accepted |
| [049](049-drift-that-starts.md) | Drift starts from a light lean, follows an S-bend, and its key no longer spins the craft over a crest; the touch button never spins | Accepted |
