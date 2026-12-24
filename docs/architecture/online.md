# Online: sharing, the race API and live rooms

Three ways to race someone, each needing a bit more server than the last:

| | What it needs | State |
|---|---|---|
| **Share a track or a challenge** | Nothing. The whole track fits in the link | Built |
| **The race API** | A small Node server and a SQLite file | Built. Publishing and browsing races is switched off until the game uses it |
| **Race live** | The same server, over a WebSocket | Built: private and public lobbies, leagues, chat, spectating |
| **Ghosts and verified times** | Replays | Not built ([below](#replays-the-next-step)) |

How it plays is in [Online racing](../features/online-racing.md). This page is about how it works.

## What makes it manageable

* `src/sim/` is plain JavaScript with no browser in it, so the server can run the *same* physics as the game ([004](../decisions/004-pure-sim-layering.md)).
* The simulation moves in fixed steps, so a run is decided entirely by the track and the inputs.
* A track is a few hundred bytes. Audio is never part of it.
* A ship's position is three numbers, `(s, x, y)`, so it's cheap to send.

## The music stays put

Songs are never uploaded. A track names its song by id, and each player's game loads that song from the site. A track built on your own mp3 carries no audio; whoever opens the link races it to the built-in loop.

## Share codes

`#race=<code>` holds a whole track in about 450 characters (`src/share/trackCodec.js`), and `#join=<code>` holds a challenge with a time to beat (`src/share/challenge.js`). Both work on any static host. The code refers to pieces, zones and items by their position in a table, which is why those tables are append-only ([014](../decisions/014-share-codes.md)).

## The race API

`server/api.js` is written against the web's own `Request` and `Response`, so it isn't tied to Node ([015](../decisions/015-hosting-and-race-api.md)). `server/dev.mjs` puts it on a port; despite the name, it runs in production too.

| Endpoint | What it does |
|---|---|
| `POST /races` (off) | Publish a share code. The server rebuilds the track to check it's sound. Same code, same id |
| `GET /races`, `GET /races/:id` (off) | Browse, or fetch one |
| `POST /races/:id/runs`, `GET /races/:id/leaderboard` (off) | Submit a time, or see the best |
| `/auth/...` | Accounts ([035](../decisions/035-accounts.md)) |
| `/tracks/...` | The library's default tracks, as edited by an admin |
| `POST /presence` | How many people have the game open |
| `/visits/...`, `GET /stats` | [Visitor numbers](../features/analytics.md) |

The `/races` routes are built and tested but **switched off** (`publishing` in `createApi`) until the game has a use for them.

The server limits what one address can do: sign-ups, logins, lobbies opened, codes tried and connections ([045](../decisions/045-rate-limits.md)). The numbers are in `server/rateLimit.js`.

Storage sits behind one interface with two versions: in memory for the tests, and SQLite for everything else ([037](../decisions/037-sqlite-database.md)).

Times are self-reported and stored as `verified: false`. We take people at their word until there are replays to check it against.

## Live rooms

**Everyone simulates only their own ship** and tells the room where it is about 20 times a second. The room passes that on. Nobody waits on the network to steer, and the server does next to no work ([016](../decisions/016-multiplayer-model.md), [028](../decisions/028-live-rooms.md)).

* **Other ships are drawn 100 ms in the past**, gliding between the last two positions received.
* **The start is one instant on the server's clock.** Each client works out how far its own clock is off from a few pings (`src/net/clockSync.js`), counts down to that instant and starts the song on GO.
* **Weapons are applied by the victim.** The shot is relayed with the shooter's position, and each player's own machine decides if it was hit. Nobody else can ever move your ship.
* **The room is sceptical.** It clamps every number, limits how often you can send, ignores ships that teleport, and turns down finish times nobody could manage. That's plenty among friends. It wouldn't do for prize money.
* **Rules and sockets are kept apart** ([029](../decisions/029-transport-independent-rooms.md)). `server/room.js` knows the rules and nothing about the network; `server/wsServer.mjs` is the reverse.
* **Links outlive the room** ([043](../decisions/043-reusable-lobbies.md)). A private room's code and track are kept in the database, so its link works after everyone has left or the server has restarted.

The message types are listed at the top of `src/net/protocol.js`, which both sides import.

## Replays: the next step

Record the inputs of a run, one set per simulation step, and compress the repeats: a few KB for a whole race. As the simulation always gives the same answer for the same inputs, that buys two things:

* **Ghosts.** Play the inputs back and race your friend's best run whenever suits.
* **Verified times.** The server replays the run and sees for itself.

It only works while `src/sim/` stays honest: no `Math.random`, no clock, no dependence on frame rate. Hence the rule.
