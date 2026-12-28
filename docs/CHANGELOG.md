# Changelog

What changed, newest first. The reasoning behind the bigger calls is in the [decision records](decisions/README.md).

## The tracks are surf spots

* **Every racetrack is named after an Irish surf spot**: Inch Reef (*the legend*), Strandhill (*is flying*), Kilkee (Double Dropping Yokes), Lahinch (*is mingin'*), Riley's (*State of*), Bundoran, The Peak (*has lost the plot*) and Enniscrone (*is drowsey*). The radio and the music credits keep the songs' own names.

## Drift that starts when you ask, with spray

* **Drift triggers far more readily**, above all on phones: a light lean of the stick is enough, it works from half of cruise speed, and it follows you through an S-bend. The first boost comes sooner ([drift](features/drift-and-pump.md#drift-crash-team-racing-style)).
* **Fixed:** holding Shift (or DRIFT) over a crest spun the craft and crashed it. On a phone, steering hard could brake you out of a drift.
* **Spray off a drift**, like snow off a board, and a rooster tail when you slide across a boost pad.

## Pills, real gaps and smashing through

* **Three pills**, pressed tablets with an imprint: **cherry** (new), then **mitsi**, then **ghost**, each stronger than the last. They shout *YUUUPPP*, *YUUPPAAAHHHHH* and *YUUPPP OUVIHHHH* instead of WARP, and no boost message cuts them short ([pills](features/portals.md)). Double Dropping Yokes has 9, *is drowsey* 12 and *is flying* 13.
* **Every orb is the same shape**, told apart by colour. The snare's pads and the bass's ringed planets are gone: the snare is magenta, the bass violet, and both sit on the hats' curve.
* **The hole behind a fence is a real gap in the road** ([decision 048](decisions/048-real-gaps-smashing-pills.md)).
* **Fixed:** messages went by too fast on screens above 60 Hz.
* **Boosting smashes through** fences and gauntlet blocks.
* **Jumping into a loop or corkscrew swoops you onto it**, where it used to snap you there.

## Surfing the banks

* **Surf lines**: runs of banks have a curve of orbs to ride, up the wall and down again ([racing](features/racing.md#surf-lines), [decision 047](decisions/047-surf-flow.md)). The scattered orbs are roughly halved, and the green ones follow a slow curve.
* **No more spikes**: the red slalom cones are gone.
* **Loops and corkscrews** have boost pads and keep your speed. The craft turns and leans as you steer, and the camera no longer goes through the road.
* **In the air over a bend** the craft leans in, on a ribbon of light.
* **Hurdles are proper fences**, with posts, a striped hoarding and a ditch. They follow the road's surface and leave a bank open.
* **More pills and ghosts** on Double Dropping Yokes (7), *is drowsey* (10) and *is flying* (10); **more pints** on the rest. `PINT` is an item in the builder.
* **Fixed:** turning corkscrews had a boost pad floating beside them. On a banked corner, whether you cleared a hurdle was measured from the middle of the road and not from under you.

## Songs named as they are on SoundCloud  (branch `feat/soundcloud-names`)

* **The songs have their SoundCloud names**, and each links to its own page: John B Keane is *the legend*, Oro Mo Bhadin *is flying*, Yu Ming Lush *is mingin'*, Well Below Remix *State of*, Mumbro Top *has lost the plot*. Drowsie Maggie is now *is drowsey*; it isn't on SoundCloud yet, so the radio links to the artist's page. The song ids haven't changed, so old links and scores still work.
* **The radio credits Double Dropping Yokes to Rubberbandits**, still linking to YERRMAAN's SoundCloud (`artist` in [index.json](architecture/data-formats.md#song-library)).
* **YOUR TRACK is gone from the track list.** Race the track you're building with RACE in the builder.

## The builder on a phone, and portals on Double Dropping Yokes  (branch `feat/mobile-builder`)

* **The track builder works on phones and tablets**, both ways up: one stack of name bar, 3D view, tools, timeline and a tabbed drawer, where there used to be four panels on top of each other ([track builder](features/track-builder.md#on-a-phone-or-tablet), [decision 046](decisions/046-compact-builder.md)). Two fingers move and zoom the view. UNDO, REDO, DEL and FIT have buttons. The timeline scrolls and zooms.
* **Double Dropping Yokes has a ghost and a tablet portal**, one ahead of each of its back-to-back drops ([portals](features/portals.md#in-the-shipped-tracks)).
* **FIT (`F`) shows the whole track**, however long, on any screen. Long ones used to run off the edge.
* **Fixed:** the Sharp Left and Sharp Right pieces had an icon most fonts don't have, so it showed as an empty box.

## Names, lobbies that last, visitor numbers and proper phone menus  (branch `feat/lobby-names-analytics-mobile`)

* **Everyone gets a name.** Joining by link skipped the only screen with a name box, so guests were all "RACER". The box is now on the racer screen, which everybody going online passes through.
* **Private lobby links can be reused**, after everyone has left and after a server restart ([decision 043](decisions/043-reusable-lobbies.md)). If you drop out, the menu offers **REJOIN**. A phone that goes quiet is dropped after half a minute, so it can't sit there as host.
* **Visitor numbers without cookies**: visits, where they came from, tracks raced and time on the site, for admins in **SITE STATS** or `npm run admin -- stats` ([visitor numbers](features/analytics.md), [decision 044](decisions/044-cookieless-analytics.md)). There's a **PRIVACY** page, and the font is now served from the site.
* **The menus fit a phone**, both ways up, and the loading screen has the logo on it.
* **Security:** `?server=` on the address now only works on a local page. On the live site, a doctored link could have sent a player's login token to someone else's server.
* **Fixed:** importing a file with pieces the game doesn't know wrecked the track you had open. Results are built as text, never HTML. Request bodies are capped at 64 KB.
* **GITHUB** link in the footer, and the docs were rewritten.

## Deploy fix

* `better-sqlite3` pinned to 11.10.0, which has ready-made Node 20 builds (the server's Node; 12.x needs Node 22) ([deployment](deployment.md#releasing)).

## Race intro, songs in step with the race, combo tricks, a cleaner mix  (branch `feat/room-leagues`)

* **Aerial intro**: a new race opens with a quick look at the whole circuit from above, then swoops down to the grid for the countdown. Any key or tap skips it; not on a retry or online ([racing](features/racing.md#flow)).
* **The race keeps in step with the song** ([decision 042](decisions/042-song-sync.md)): `RACE_PACE` 1.75 -> 1.55 (what racers really average); fall behind the song and a **song pull** speeds you up a little until you catch up; the finish line is where the outro starts, and an early finisher's music crossfades to the outro. The builder fills to that finish and marks it on the timeline. All shipped tracks regenerated.
* **Slower countdown**: 3-2-1-GO now steps every two beats (about a second each), not every beat.
* **Spin combos**: each spin past the first in one air holds the trick boost at full for 0.6 s more.
* **Quieter effects**: the effects bus 0.7 -> 0.45, rival engines less than half as loud, high-passed out of the kick and bass, and no echo on effects; the tension tone is softer.
* **Fixed**: the fastest AIs could fly off a leap into the next launch's gap and respawn before it forever. Launches now get 16 beats of road between them.

## Corkscrews, hairpins, Well Below's real mix  (branch `feat/room-leagues`)

* **Corkscrew** and **Corkscrew (L)**: the road rolls a full turn round a helix and carries straight on, a barrel roll ([terrain](features/terrain.md), [decision 041](decisions/041-corkscrews-and-hairpins.md)).
* **Turning Cork L / R**: a loop that turns 90 degrees as it goes over, so you come out upright, heading left or right. Both are in the builder's palette after Leap.
* **Hairpins in the shipped tracks**: 180s made of two Sharp corners the same way, alone or as switchbacks, in hat-led and percussion drops and arpeggio breakdowns. More sharp corners elsewhere: S-bends in bass drops, corners in calm and overtake stretches, square corners round a booster. Generated tracks cycle loop, corkscrew, turning corkscrew; Yu Ming Lush and Mumbro Top have both kinds of corkscrew.
* **Well Below Remix plays `ride_among_bushes.mp3`**, the bounce of the set's current arrangement (243.7s, was the older 195.7s `well below remix.mp3`, which did not match the set). Its events, timing and track were re-imported from it.

## Leagues in rooms, change track between races, John B Keane follows its mp3  (branch `feat/room-leagues`)

* **Private rooms race leagues**: LEAGUE and SPRINT LEAGUE when opening a room or from the host's CHANGE TRACK. Points per finishing position, the table in the lobby, NEXT RACE after the results ([online-racing.md](features/online-racing.md#leagues)).
* **The music is credited to YERRMAAN** on THE MUSIC screen, the radio card and in both licences.
* **CHANGE TRACK** in a private room, in the lobby or after the results: the room moves on to another track without anyone leaving.
* **John B Keane races to `moderation.mp3`'s arrangement**: the set's kick and bass came in 5 bars early and broke down 8 bars late compared with the mix, so the generated track's first break was in the wrong place. New `import-song --fit-drums` lets the mix's low end decide ([decision 040](decisions/040-mix-decides-the-drums.md)). The drink / moderation cues were checked against the mix and already lined up.

## An open site, LOG IN and SIGN UP  (branch `feat/open-site-accounts`)

* **No site password**: anyone with the link can play ([decision 039](decisions/039-open-site-accounts-for-saving.md)). An account is for saving and sharing tracks, which comes next.
* **Separate LOG IN and SIGN UP forms** in the menu's style. SIGN UP asks for the password twice and checks the rules before sending (`net/authRules.js`, shared with the server).
* **Account button**: a quiet LOG IN in the landing page's footer, and one at the top right of the builder, which opens the forms in a dialog over the track. Logged in, both show your name. The builder's opens a LOG OUT menu.

## Two-thumb touch controls  (branch `feat/mobile-thumb-controls`)

* **Touch steering is a left-thumb stick**: it floats to wherever the thumb lands on the left half and steers by degrees; pull down to brake ([decision 038](decisions/038-two-thumb-touch.md)).
* **The right thumb has the actions**: DRIFT, HOP, ORB and REAR, smaller and see-through, in the corner. The throttle is held for you on touch.
* The touch HUD is slimmer so the road stays in view, and the fullscreen button no longer sits on top of EXIT.

## Straight orb shots, F + back for the rear weapon, accounts  (branch `feat/radio-entry-points`)

* **Orb shot sounds**: firing is a laser "pew" (`SoundEffects.laser`); a shot that hits an obstacle or a racer sounds the crash.
* **Flips in the cockpit**: in a wormhole's first-person view, an air spin rolls the view with the craft.
* **A real database**: users, races, times and edited tracks are in SQLite (better-sqlite3, server only) in `/var/lib/acidracer`, outside the folder a deploy syncs. Admin is a flag on the account, set on the server with `npm run admin -- grant <name>` (also `revoke`, `list`, `backup`). The old JSON file is imported on first start ([decision 037](decisions/037-sqlite-database.md)).
* **R no longer restarts mid-race**: it only retries from the results card (not in a league, not online).
* **Fire is one key.** Tap **F** for an orb shot; **F + Down** (either first) fires the track's rear weapon, the pint exhaust by default. Touch has **ORB** and **REAR** buttons; `E` is gone ([decision 036](decisions/036-straight-orb-shots.md)).
* **Orb shots**: one orb is one shot, you carry up to five. A shot flies straight out of the nose instead of following the road, smashes the first obstacle it touches, and jolts the racer it hits; the third hit on the same racer stalls them.
* **Fix:** the orb shot's cooldown never ran out, so only one orb shot could be fired per race.
* **Accounts**: SIGN IN on the landing page, to create an account or sign in (name + password). Admins get **SAVE AS DEFAULT** and **SHIPPED TRACK** in the builder for library songs: the edited track is what everyone races for that song, in quick races, leagues and online ([decision 035](decisions/035-accounts.md), [deployment](deployment.md#admins)).
* **acidracer.ie**: `deploy/nginx-acidracer-ie.conf` serves the same site under the new domain (www redirects to it); setup in [deployment](deployment.md). Deploys reload PM2 with `--update-env`.
* The server accepts tracks up to 20,000 units long (the library's own tracks had outgrown the old 12,000 limit).

## Race pace, volume controls, a Rubberbandits track  (branch `feat/radio-entry-points`)

* **Races last as long as their songs.** The song is now laid along the track at the pace of a racer holding the throttle and boosting (1.75 times cruise, `RACE_PACE`), not at cruise, so a race no longer ends halfway through the song. The builder's timeline and FILL / TRIM TO SONG use it too, and every generated track was rebuilt to fit. John B Keane's hand-built track (made at cruise pace) was retired for a generated one ([decision 034](decisions/034-race-pace.md)).
* **Bots race harder**: they hold the throttle and boost every beat, as a player collecting orbs would.
* **The song plays out after the finish**, instead of fading, until you choose what's next.
* **SOUND** on the landing page: music, effects, and boost & wind volumes, saved in the browser. The boost starts at half volume.
* **Double Dropping Yokes (rework)**: The Rubberbandits' song, lightly reworked, raced with John B Keane's events for texture. `import-song` can now import a song with no Ableton set (`--events-from <id> --bpm n`). Credited on THE MUSIC screen and in `MUSIC-LICENSE.md`.

## Radio entry points and release edits  (branch `feat/radio-entry-points`)

* **ACID FM, the landing-page radio**: a now-playing card on the landing page that plays the library songs in random order. In a race it shows the race's song. Clicking it opens the song on SoundCloud (or the artist's page) in a new tab. See [the radio](features/menu-and-leagues.md#the-radio) and [decision 033](decisions/033-menu-radio.md).
* **The radio tunes in just before a drop**, not just anywhere: the importer reads each mix's waveform for the bars where the low end comes back, and stores a point about 3 seconds (whole bars) earlier as `radio` in `song.json`. `npm run radio-entries` finds them for the mixes already in the library.
* **Release edits in the library**: John B Keane (`moderation`, same arrangement as before, so the hand-built track still fits), Oro Mo Bhadin (`oro_mo_bhadin_5`), Yu Ming Lush (`Mingin`, which starts at bar 5 of the set) and Mumbro Top (`mumbro_top_2`) now race and play on the radio in their release versions, with tracks regenerated to match. The old Oro Mo Bhadin bounce came from an earlier arrangement and its events were out of step with it; the new one lines up with the set. Re-importing no longer moves a song to the end of `index.json`.
* **Release edits**: `import-song --set-bounce <whole-set bounce>` imports a mix exported from just part of the arrangement. It finds where the edit starts by matching the audio and moves the events and cues to fit, so the set's playground sections never reach players ([adding a song](guides/adding-a-song.md#release-edits)).

## Music licence and credits, a simpler landing page  (branch `feat/track-flow-and-ships`)

* **Landing page**: only **RACE** and **BUILD TRACK**. RACE opens **QUICK RACE** (track select, as before), **PRIVATE LOBBY** (open a room or join with a code) and **PUBLIC LOBBY**, which shows how many people have the game open (`POST /api/presence` heartbeat; [menu-and-leagues](features/menu-and-leagues.md)). Fullscreen is an icon in the corner; MUSIC & CREDITS is a small footer link.
* **Fix:** the race API now accepts an `/api` prefix, so the REST routes work behind nginx (which forwards `/api/...` unchanged).

* **Licences**: the code is MIT (`LICENSE`); the music is all rights reserved, free to listen and download for personal use (`MUSIC-LICENSE.md`). See [decision 032](decisions/032-music-licence.md).
* **THE MUSIC** on the main menu: credits, the licence in short, and a SoundCloud link per song. The results card links to the song you just raced. Links come from an optional `soundcloud` field in `public/songs/index.json`, which `import-song` now keeps on a re-import. Each song can also list its **sample credits** (`samples`) and an **AI disclosure** (`ai`, for Mumbro Top's placeholder voice), shown under it.
* **AI opt-out**: `robots.txt` turns away AI-training crawlers, `/.well-known/tdmrep.json` and a `tdm-reservation` header reserve the music from text and data mining.

## Calmer tracks that follow the song, orb shots, new craft  (branch `feat/track-flow-and-ships`)

* **Less noise**: out on the track only one in three taps and hat orbs, and one in two notes and bass orbs, appear (the odd stride keeps the lanes alternating); hurdles are one in sixteen taps instead of one in eleven, slalom phrases one in eight, bass orbs eight beats apart, orb trails five orbs, and each wall ride or corner has one boost pad per side. **Breakdowns are the exception**: every orb, no hurdles or cones ([features/rhythm.md](features/rhythm.md)).
* **Sharper corners**: new `sharpL` / `sharpR` pieces turn 90 degrees in 4 beats (a radius of 25 instead of 38). Generated tracks use them for the bass-entry corners, zig-zags and arpeggio runs; John B Keane's hand layout turns each 90 into a sharp corner plus a short straight so it stays in step with the song.
* **Tracks that read the arrangement like a producer** ([features/generated-tracks.md](features/generated-tracks.md)): a breakdown with a running arpeggio becomes a **wormhole of turn after turn**, a breakdown of held pads with little drumming becomes **big floaty leaps** (new `leap` piece: 12 beats, about 3.5 s of air) in an echo zone, and any other breakdown is an **open road with orb trails to overtake on**. Arpeggio runs inside a drop become chains of sharp corners. `npm run regenerate-layouts` rebuilds every song's track from its stored `events.json` (no Ableton needed).
* **Fix: a jump inside a tunnel no longer silences the song.** The air-time dive and the zone filter used to stack (a tunnel's 650 Hz times the jump's dive was about 80 Hz); now the stronger muffle wins and nothing but a crash goes below 380 Hz ([decision 031](decisions/031-calmer-tracks-orb-shots-craft.md)).
* **Orb shot**: every orb you collect is a round (wall pads are not); press **E** (the **ORB** button on touch) with 3 orbs to fire a bolt ahead that slows the first racer in its lane. A new ORBS box in the HUD counts them. Online, the shot is relayed like any weapon and the victim applies it to themselves ([features/weapons.md](features/weapons.md)).
* **Five craft designs** (`src/gfx/shipDesigns.js`): the dart (Gerry), twin pods with a slung cockpit (Keane), a saucer (Pat), a needle (Viper) and a barge with a barrel down each side (Paddy). `look.design` in `characters.js` picks one.

## Public lobby  (branch `feat/public-lobby`)

* **PUBLIC LOBBY (ONLINE)** on the main menu: pick a racer and the server puts you in an open public room with strangers (the fullest open lobby that races a track you have), or opens a new one on a random track. Nobody is host: the race starts 8 s after two racers are ready, anyone still loading watches instead of holding it up, and after the results the room goes back to its lobby on a different track. **No chat** and no invite link in a public lobby. See [features/online-racing.md](features/online-racing.md).

## Spectators and a boost fix  (branch `feature/spectate-and-boost-fix`)

* **Joining a room mid-race** no longer fails: you arrive as a spectator, in the lobby, and choose **WATCH THE RACE** (the camera follows a racer, ◀ ▶ or the arrow keys switch, the song joins at the right point) or wait. At the rematch spectators become racers. Spectators never gate the start, the finish or the results ([features/online-racing.md](features/online-racing.md)).
* **Boost fix**: the second and third grid slots sat at x = ±4.5, just outside a boost pad's reach (±4.2), so anyone not steering to the middle missed the pads. All slots are now inside the pad (a test guards it); the touch "BOOST" button is renamed GAS, which is what it is.

## Lobby chat  (branch `feature/lobby-chat`)

* **Chat in the room lobby**: text box and log under the racer list. The server cleans each line (200 characters, no control characters), rate-limits it (one per 0.6 s per player), relays it to everyone, and keeps the last 40 lines to replay to people who join later. See [online-racing](features/online-racing.md).

## Phones and tablets  (branch `feature/mobile-controls`)

* **On-screen controls** during a race on touch devices: touching the left or right half of the screen steers, GAS/BRAKE, and round HOP, DRIFT and FIRE buttons. Each holds a key code on `PlayerInput.setKey`, so the ship cannot tell touch from keyboard; buttons are multi-touch ([features/touch-controls.md](features/touch-controls.md)).
* **Fullscreen** button on the menu and in the race (Android and desktop); on iPhone, Add to Home Screen runs it fullscreen. Landscape is requested, and portrait shows a "turn your phone" screen.
* The builder remains desktop-only.

## Test deployment  (branch `feature/drift-pump-online`)

* **Live at https://acidracer.mullark.ie** on a shared Hetzner box: nginx serves the build and proxies `/api` and `/ws` to a PM2 process; the whole site is behind basic auth because it hosts unreleased songs ([030](decisions/030-hetzner-test-deployment.md), [deployment.md](deployment.md)). `./deploy/deploy.sh` releases; `server/dev.mjs` honours `HOST`.

## Turning, drift, pump track and live racing  (branch `feature/drift-pump-online`)

* **The craft turns**: the nose follows its motion and the craft leans; the camera swings with it ([027](decisions/027-turning-drift-pump.md)).
* **Drift** (Shift/Z while steering): a slide that charges three tiers and boosts on release; **pump track** piece: crest-timed Space for a streak boost; racers have `drift` and `pump` stats.
* **Live head-to-head rooms**: lobby, invite link (`#room=CODE`), shared countdown on the server clock, interpolated remote ships, relayed weapons, finish times, rematch ([028](decisions/028-live-rooms.md), [029](decisions/029-transport-independent-rooms.md)). `npm run server` now serves WebSockets at `/ws` too.
* Tests 105 -> 138 (room rules, real two-client server test, clock sync, interpolation, drift, pump).

## Menu, racers, leagues and element orbs  (branch `feature/menu-characters-league`)

* **Menu** as the landing page: RACE / BUILD TRACK; track select with the six library tracks plus your own; leagues; racer select ([023](decisions/023-menu-and-courses.md)).
* **Five racers** with their own stats and orb affinities; the AI field uses the rest ([024](decisions/024-characters-as-data.md)).
* **Element orbs**: green hats (a shuffle that weaves), magenta snare taps, blue melody gems, orange bass orbs, snare hurdles to hop, slalom cones; bass-entry corners in generated tracks ([025](decisions/025-element-orbs.md)).
* **Quieter boost**: a fifth of the level, on the next beat, at most every two beats, and the mix no longer thins on a boost.
* **Challenge links** (`#join=`) with a time to beat ([026](decisions/026-challenge-links.md)); live rooms still need a server.
* Songs now carry a world (`--theme`) and the index has `bpm`, `beats`, `theme`; tests 69 -> 105 (the rhythm tests had silently not been running; now they do).

## Music-driven tracks and a rhythm layer  (branch `feature/music-driven-tracks`)

* **Five songs imported** with their instrument tracks: Oro Mo Bhadin, Yu Ming Lush, Well Below Remix, Mumbro Top, Drowsie Maggie; John B Keane re-imported for timing and events ([020](decisions/020-events-from-ableton.md), [021](decisions/021-generated-layouts.md)).
* **Rhythm layer**: taps on the snare, notes on the melody, posts on the hats, pillars on the bass, bands on the kick, spawned ahead of the player to land on the beat ([018](decisions/018-rhythm-spawner.md)); BEAT streak in the HUD.
* **Timing**: the importer measures the beat-grid offset and tempo drift against the mix ([019](decisions/019-timing-alignment.md)).
* **Generated tracks** from the arrangement: echo intro/outro, risers, tunnels in breakdowns, boosters and jumps on drops, flavour by the loudest instrument, a wormhole and jump finish.
* **Soft boost**: a slice of each song's own sample on the 16th-note grid, replacing the harsh synth sweep ([022](decisions/022-soft-boost-sample.md)).
* Tests grew from 59 to 69; `tools/import-catalogue.sh` re-imports the catalogue.

## Terrain, worlds, weapons, portals, sharing and a race API  (branch `feature/slopes-themes-weapons-portals`)

* **Terrain:** Steep Up/Down, Sweep Left/Right (long, strongly banked), Loop and Loop (L) with a per-sample road normal and a sideways drift ([009](decisions/009-loops-via-road-normal.md)).
* **Worlds:** five theme presets and four colour overrides, stored in the project ([011](decisions/011-live-theme-palette.md)).
* **Weapons:** pints charge a data-driven weapon; the black-smoke pint exhaust, oil slick and shockwave; smoke sprites, a smoky victim overlay, per-race type and cost ([012](decisions/012-weapons.md)).
* **Portals:** ghost and tablet pickups; first a teleport to the next wormhole, then (after review) a small off-centre target that starts a 2.5 s invincible warp burst with a wormhole tunnel effect ([013](decisions/013-portal-warp.md)).
* **Sharing:** `#race=<code>` links and the SHARE button ([014](decisions/014-share-codes.md)).
* **Server:** race API with memory and file stores, validation by rebuilding the track, `npm run server` ([015](decisions/015-hosting-and-race-api.md)).
* **John B Keane layout** gains a steep section, a sweep and a loop; corner pairs re-searched.
* Docs: terrain, worlds, weapons, portals, online architecture, decision records, roadmap, guides.
* Tests grew from 27 to 59.

## Modular restructure and documentation  (branch `feature/wormhole-and-restructure`)

* Split the single-file prototype into `sim/`, `audio/`, `gfx/`, `race/`, `ui/`, `app/`, `util/`, `styles/` with a shared `app` context, a soft 300-line cap and ESLint ([004](decisions/004-pure-sim-layering.md), [017](decisions/017-workflow.md)).
* Wrote `CLAUDE.md`, the `docs/` tree, standards and guides.
* Fixed the demo-load hang: the offline render of one 4000-node graph took 76 s; chunked rendering (8-bar chunks plus a 5 s tail) brings it to about 5 s.
* **Wormhole:** closed light tube, cockpit camera blend, filter sweep, ghosted in the builder ([010](decisions/010-wormhole.md)); placed in the final drop of the John B Keane track before the jump finish.

## Songs, pints and a track that fits  (on `main`)

* Importer for Ableton projects: tempo and cue positions from the `.als`, samples copied by clip name, song length measured from the bounce ([005](decisions/005-songs-from-ableton.md)).
* **Pints** from `drink` cues, the song's own sample on collection, a one-second boost, and the `moderation` cut-off ([007](decisions/007-pints-and-cues.md)).
* Hand-built John B Keane layout against the song's sections ([006](decisions/006-layout-generation.md)).
* Gameplay: bobsleigh corners with an outside wall, wall boost pads, orb trails, a hop that clears obstacles, jump ramp assist and a respawn that backs up a piece so you never respawn on a jump (the earlier respawn loop is gone).

## First playable  (on `main`)

* Track builder in the style of the Tony Hawk park editors: palette, inspector, waveform timeline with the track laid over the song, undo, autosave.
* Race with floaty physics, boosts, wall rides, jumps, three AI rivals, HUD and results.
* Reactive music: air muffle, boost thinning, crash dive, wall-ride resonant sweep, rival Doppler engines and a tension tone, zones (tunnel, echo, hype) ([008](decisions/008-reactive-audio.md)).
* The stack and the track-space and beat-time models ([001](decisions/001-vanilla-stack.md), [002](decisions/002-track-space-simulation.md), [003](decisions/003-beat-time.md)).
