# Roadmap

Where the project is, what is known to be rough, and what comes next. Decisions behind each item are in [decisions/](decisions/README.md); the online plan is in [architecture/online.md](architecture/online.md).

## Where we are

| Area | State |
|---|---|
| Builder | 18 pieces, zones, items, undo, autosave, JSON export/import, share links, world and weapon panel |
| Racing | Hop, tricks, drift with charge tiers, pump track, boosts, wall rides, bobsleigh corners, loops, steep climbs, jumps, three rubber-banding rivals, weapons, portals/warp |
| Music | Reactive mix, zones, wormhole sweep, song cues, one-shot samples |
| Songs | Six: John B Keane (hand-built), Oro Mo Bhadin, Yu Ming Lush, Well Below Remix, Mumbro Top, Drowsie Maggie (generated from their arrangements) |
| Rhythm | Hat, snare, melody and bass orbs, hurdles and slalom cones, scenery, all timed to the song; a quiet boost |
| Menu | RACE (quick race, private lobby, public lobby with an online count) / BUILD TRACK, track select, leagues, five racers, challenge links, music credits |
| Online | Share codes; race API (publish, fetch, browse, run submission, leaderboard); **live head-to-head rooms** (lobby, invite link, shared countdown, interpolated ships, relayed weapons, finish times). Accounts (sign in, admins edit the default tracks). Not yet: replays and verified times, production hosting (a test box exists) |
| Quality | Lint clean, 105 tests, production build; browser checks by script, not by hand |

## Known limitations

* **Pints drift against the song.** They are placed at the nominal cruise position for their beat; boosts and crashes move you relative to that.
* **The AI ignores pickups and weapons.** Rivals do not steer for pints, orbs or portals (they can hit them by chance) and never fire.
* **Generated tracks have not been driven end to end.** The importer, generator and rhythm layer run and load for every song, and the layouts are length- and crossing-tested, but nobody has played them through, so pacing (where the loops, jumps and wormhole fall) is unjudged.
* **Instrument roles are heuristic.** Drowsie Maggie's custom drum rack was classified by how its pads are played; the boost slices were picked by loudness. Neither has been checked by ear.
* **Drowsie Maggie is unfinished** and the current `.als` (11 Nov) has no bounce; the import uses the 6 Nov one.
* **Taps are collected by driving through them**, not by a button press. A hit button (with timing grades) would make "tapping along" literal.
* **The track is long and thin** (about 564 x 4000 units for John B Keane), so the builder's fit-view cannot frame it all.
* **The "in moderation" cut-off and the new sounds have not been heard.** Audio was checked through parameter values, and the game has not been played with a real keyboard.
* **The player's own exhaust cloud** sits around the chase camera; the amount of smoke is a taste call.
* **Live racing needs a reachable server.** `npm run server` works on a LAN or a tunnel; a password-protected test deployment runs at acidracer.mullark.ie ([deployment](deployment.md)); there is no production hosting yet. Ships don't collide online, there is no AI or spectating, and a dropped connection ends your race (no reconnect).
* **Drift and pump numbers are tuned by feel** and checked in a browser, not by long play; rivals don't drift or pump.
* **Online times are self-reported** and only sanity-checked.
* **Character balance is untested by play.** The stats were set by feel; only the direction is tested.
* **Names**: John B Keane was a real person; check the name is fine to ship publicly.
* **Hurdles may be hard to read** at speed (a pink bar across the road); the hop window is generous but the first one catches people out.
* **Weapons are single-player.** Per-ship state supports anyone firing, but nothing triggers it.
* **Run times are unverified.** The API stores them with `verified: false`.
* **Glyphs** in the palette depend on the browser's fallback fonts (some arrows rendered as empty boxes in VT323; the affected ones were replaced).

## Next (small, well understood)

1. **Open the PR** for the latest feature branch and merge it (`main` has the work up to the menu, racers, leagues and challenge links).
2. **Save and share tracks with an account** ([038](decisions/038-open-site-accounts-for-saving.md)). Building stays free; SAVE and PUBLISH need you to be logged in, and open the login dialog (`openAuthDialog`) if you are not, then carry on. SAVE stores the share code under your account (`POST /my-tracks`; store: `listTracksByOwner`, `deleteTrack`; about 50 tracks each). MY TRACKS (in the builder's account menu) lists, reopens and deletes them. PUBLISH makes one public: short link, leaderboard, a browse list. A track built on the user's own song keeps the song's content hash and BPM, and whoever opens it is asked for that file, checked against the hash. The audio never leaves their device. Real song uploads stay under "Community song uploads" below.
3. **AI that plays the game**: steer toward pints when the lane is cheap, fire the weapon at a rival ahead/behind, aim for portals on easy lines.
4. **A hearing pass**: play John B Keane end to end with a keyboard and an ear; tune the moderation cut-off, the smoke, the warp sound and the zone sweeps.
5. **Play and tune the five new songs**: pacing, tap density, which sections get loops and jumps; swap boost slices that don't sound right; add cue samples (like the pints) from the vocal samples in Yu Ming and Mumbro.
5b. **Re-bounce Drowsie Maggie** from the current set and re-run `tools/import-catalogue.sh`.
6. **Layout tools**: a "fit whole track" that frames long tracks (tilt and zoom to the bounding box), and a loop/steep/sweep-aware self-crossing warning in the builder.

## Later (needs design)

* **Hosted deployment** of the race server (Cloudflare Durable Objects adapter for `Room`), **replays and verified times** (online stage 3), reconnecting, ship collisions online, skill-based matchmaking and a name filter / reporting for the public lobby.
* **Tap grades**: a hit button with Perfect / Good timing against the beat, scored per song.
* **Key-aware boost**: pitch the boost sample to the song's key from the melody events.
* **Generated-track tuning from data**: use the events' density to size pieces (more hats -> tighter corners), place pints and cues for any song, detect chorus vs verse by repetition.
* **Audio rights for sharing**: songs travel by id and content hash only; the events file is safe to share.

* **Replays and ghosts** (online stage 3): record inputs per sim step, store with the run, re-simulate in Node to verify, draw ghost ships.
* **A real database adapter** (D1 or KV) and deploy on Cloudflare Pages and Workers; accounts (anonymous handle first), rate limiting, moderation of names.
* **Live multiplayer rooms** (online stage 4): Durable Object rooms, clock sync, snapshot interpolation, victim-authoritative weapons.
* **Song matching by content hash**, so shared races can use a song the receiver supplies locally without the audio ever being hosted.
* **More terrain**: banked-wall sections that take you onto the ceiling, branching routes with a shortcut, moving obstacles.
* **More weapons and pickups**: shields, mines with a trigger delay, a "reverse controls" smoke, power-ups that depend on the song's samples (each sample a pickup kind).
* **A track-length-aware auto layout** that places jumps on crash cymbals and wormholes in the final drop by detecting song structure from the clip names.
* **Mobile**: on-screen buttons and fullscreen are done ([touch-controls](features/touch-controls.md)). Still open: tilt steering, a touch-friendly builder, and a play-test on real devices.
* **Accessibility**: reduced-motion option for the warp and smoke overlays; colour-blind safe presets.

* **Community song uploads**: let other artists add their own music. Needs an uploader agreement (they own the rights and grant us a licence to host and stream), a DMCA / EU DSA notice-and-takedown process and contact, storage and size limits off the game server, moderation before a song goes public, and the importer running server-side (see [decision 032](decisions/032-music-licence.md)).

## Open questions

* Which host and database (Cloudflare all-in-one, or Supabase for SQL and auth).
* How much to trust clients online (friends only, or leaderboards that matter).
* Whether rivals should be able to hurt the player once they can fire.
* Whether the portal's invincibility should be shorter on later laps or higher difficulty.
* Whether the loop should ever be skippable or failable, or stay a pure spectacle.
