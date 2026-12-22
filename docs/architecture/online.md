# Online: hosting, sharing and multiplayer

Status: **stages 0, 2 (started) and 4 (basic) are implemented; stage 3 (replays, verified leaderboards) is not.** Share links work with no server; the race API stores and lists races; live head-to-head rooms work over WebSocket ([online racing](../features/online-racing.md)). Each stage is useful on its own and none forces a rewrite of the one before.

## What we have that makes this easy

* `src/sim/` is pure JavaScript with no DOM, three.js or audio. It already runs in Node (the tests do). So a server can run the *same* physics as the browser.
* The simulation is a **fixed 1/60 step in beat time**, so a run is determined by the track and the stream of inputs. Rivals use a seeded RNG.
* A track is **data**: a few hundred bytes (pieces, zone, items, world, weapon, song id). Audio is not part of it.
* Ships are in track space `(s, x, y)`: a position is three numbers plus a few timers, cheap to send.

## The hard constraint: music

Songs are the author's own work and the mp3 is the largest, most sensitive file. The design never uploads or stores audio on a shared service:

* A race names its song by **id plus a content hash** of the exported mix.
* The host either serves the audio itself (the author's own static host), or each player supplies the file locally; the client checks the SHA-256 matches before use. Without the file the race still runs on the built-in demo song (the beat grid is the same BPM), and the pints are placed from `cues`, which are tiny JSON and can be shared.
* Cue samples (`drink.wav`) are served with the song, never uploaded to the race store.

## Stages

### 0. Share by link (done)

`#race=<code>`: `share/trackCodec.js` packs the project to ~450 characters. No server, no accounts, works on any static host. Limits: no discovery, no versions, no thumbnails.

### 1. Hosting the game

A static build (`npm run build` -> `dist/`) on any CDN (Cloudflare Pages, Netlify, GitHub Pages). `public/songs/` holds audio only for songs you are happy to serve; otherwise leave them out and rely on the hash scheme above.

### 2. A track store (shared, discoverable races)

A thin API on Cloudflare Workers (or any serverless host) with a small database:

| Table | Columns |
|---|---|
| `races` | `id` (content hash of the canonical code), `code`, `name`, `author_id`, `song_id`, `song_hash`, `theme`, `created_at`, `plays`, `schema_version` |
| `users` | `id`, `handle`, auth provider id |
| `runs` | `race_id`, `user_id`, `time_ms`, `replay` (blob), `verified`, `created_at` |

Endpoints: `POST /races` (body: share code; the server **decodes and rebuilds the `Track`** to validate it, and rejects oversize or malformed ones), `GET /races/:id`, `GET /races?sort=new|top`, `POST /races/:id/runs`, `GET /races/:id/leaderboard`. Content addressing makes `POST` idempotent and links permanent. Rate-limit by user; sanitise names (they are shown in the UI).

Versioning: the share code carries a version byte; old codes are decoded by the old reader kept in `share/`. Never reorder the id tables (see data formats).

**Started:** `server/` holds the stage-2 API: `api.js` (web-standard `Request` -> `Response`, so the same file runs on Node and on Cloudflare Workers), `validate.js` (decode the code, rebuild the `Track`, enforce limits, clean names), `store.js` (the interface, and `MemoryStore` for tests), `sqliteStore.js` (what the server runs; a D1 adapter would be the next implementation, [decision 037](../decisions/037-sqlite-database.md)) and `dev.mjs` (`npm run server`, port 8787, data in `DATA_DIR`, locally `server/data/`). Endpoints: `POST /races`, `GET /races/:id`, `GET /races?sort=new|top`, `POST /races/:id/runs`, `GET /races/:id/leaderboard`. Times are accepted unverified (`verified: false`) until replays exist (stage 3). Accounts and admin-edited default tracks are built (`server/accounts.js`, `accountRoutes.js`, `defaultTracks.js`; [decision 035](../decisions/035-accounts.md)). Not yet: rate limiting beyond the login lockout, and the client UI for publish / browse.

### 3. Leaderboards and ghosts (asynchronous racing)

Record a run as the **input stream per sim step** (steer -1..1 quantised to 2 bits, plus hop / fire / trick bits), about 60 steps per second but run-length encoded to a few KB. Because the sim is deterministic, a ghost is the replay of those inputs, and the server can **re-simulate the run in Node to verify the time** (anti-cheat with no trust in the client). Ghost ships render as translucent hulls beside you. This gives races against friends' best runs with no real-time networking.

Determinism rules to keep: no `Math.random` or wall-clock in `src/sim/`, no dependence on frame rate (already true), and replays store the BPM override and track code.

### 4. Live multiplayer (implemented: basic)

**Built:** rooms of up to 8 (`server/room.js`, `server/wsServer.mjs`), the protocol (`src/net/protocol.js`), clock sync, snapshot interpolation, lobby UI, shared countdown, relayed weapons (victim-authoritative), finish times and results, rematch. **Not built:** a Durable Object adapter, accounts, spectators, reconnection, ship-ship collisions, replay-verified results. The public lobby (quick match, no chat) is built: `server/matchmaking.js`, `Room` with `isPublic`. The notes below are the original design; where they say "will" they are now mostly done.


Rooms of up to 8 on **WebSocket** via Cloudflare Durable Objects (one object per room; it is also where a server-side authoritative clock lives). WebRTC data channels are an alternative if a relay is undesirable.

* **Model: client-authoritative own ship, interpolated others.** Each client simulates only its own ship from its own input (no input lag), and sends `{ s, x, y, vs, vx, vy, flags }` ~20 times a second. Others are rendered with snapshot interpolation 100 ms behind. Cheap, responsive, and adequate for friends. (Ship-to-ship collisions are turned off online at first; weapons are the interaction.)
* **Shared start and song sync.** The room fixes a start time on the server clock. Clients estimate clock offset with a few ping round trips (NTP style) and begin their countdown and `audio.play()` at the matching instant. The sim runs in beat time, so a player at a different BPM override is not allowed in a room: the room's BPM wins.
* **Weapons and pickups.** The shooter sends `fire`. The server checks `charge` against the room's weapon spec, then tells each victim; each victim applies `Ship.applySlow` to itself (victim-authoritative, so nobody's own ship is moved by another client). Pints are per player (everyone collects the same ones). Portals warp only their toucher.
* **Anti-cheat.** Clients are trusted for position, so the server sanity-checks speed and progress (an `s` that advances faster than `V0 * 1.8` allows is rejected) and the final time is verified from the replay as in stage 3. Good enough for friendly races; not for money.
* **Results.** The server collects finish times and publishes the room result to `runs`.

### Code layout when we build it

```
server/            Worker + Durable Object (imports src/sim/ and src/share/)
src/net/           client: socket, clock sync, remote-ship interpolation
src/share/         codec (exists); api client
```

`src/sim/` stays the single source of truth for rules and is shared by browser and server, which is why it must never import the DOM.

## Open questions

* Which host (Cloudflare gives Pages + Workers + Durable Objects + D1 in one account; Supabase is the alternative if SQL and auth are preferred).
* Accounts: anonymous handle first, OAuth later.
* Whether to let racers fire at each other before collisions exist.
