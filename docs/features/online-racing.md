# Online head-to-head racing

Race a friend live, on the same track, at the same time. The plan and the reasoning are in [Online architecture](../architecture/online.md) (stage 4); the decisions are [028](../decisions/028-live-rooms.md) and [029](../decisions/029-transport-independent-rooms.md).

## Playing

1. Start the race server: `npm run server` (port 8787). For friends over the internet it has to be reachable by them (see *Hosting* below).
2. **RACE -> PRIVATE LOBBY** on the menu -> **OPEN A ROOM** -> pick a track, or **LEAGUE** / **SPRINT LEAGUE** -> pick a racer. You are in the **lobby** with a 5-character room code.
3. **COPY INVITE LINK** and send it. The friend opens it, sees "YOU'RE INVITED TO ROOM ABCDE", taps **JOIN**, picks a racer, and lands in the lobby. (Or choose **JOIN WITH A CODE** and type it.)
4. Each player's game **loads the room's track and song**, then shows READY. The host's **START RACE** lights up when there are at least two racers and everyone is ready.
5. A shared **GET READY, 3, 2, 1, GO** counts down to the same instant for everyone, and the song starts on GO.
6. Race. You see the other racer's ship, driven by their machine. The results card shows the order as people finish. **BACK TO THE LOBBY**, and the host can start a **REMATCH** or **CHANGE TRACK**: everyone stays in the room and loads the new one.

## Leagues in a room

A private room can race a league the way QUICK RACE does: **LEAGUE · ALL TRACKS** (every library track, shortest first) or **SPRINT LEAGUE** (the three shortest), picked when the room is opened or from the host's **CHANGE TRACK** in the lobby or after the results. Each race scores the same 10 / 7 / 5 / 3 / 2 / 1 points by finishing order (`race/league.js`), but the racers are the people in the room, not the AI. The lobby shows **LEAGUE · RACE n OF m** and the table. After the results the host's button is **NEXT RACE** and, after the last race, **RACE THIS TRACK AGAIN**. Picking a single track ends the league.

The server keeps the league (`server/roomLeague.js`, carried on the `room` message as `league`), so everyone sees the same table and it survives the host changing. Someone who joins halfway starts on zero; someone who leaves keeps their row.

Up to 8 racers. No AI in an online race, and ships don't collide. Pints, orbs, hurdles and cones are all per player (everyone's rhythm layer is generated from the same song on their own machine).

## Weapons online

Fire with F as usual. Your shot goes to the room with your position; every other player's machine decides **for itself** whether it is in reach and, if so, slows its own ship (and shows the smoke or the slick). Nobody's ship is ever moved by another machine.

## How it stays smooth

* **Everyone simulates only their own ship**, so your controls have no lag.
* Your state goes out about 20 times a second. Other racers are drawn **100 ms in the past**, interpolating between their last two states (and extrapolating briefly if a packet is late) so they glide.
* The countdown uses the **server's clock**, estimated from ping round trips (the best few of the recent samples), so everyone is released together to within a few milliseconds on a local network.

## Fair play (friends-grade)

The room clamps every number a client sends, rate-limits state, ignores a ship that jumps further than any speed allows, ignores finish times faster than anyone could race, and refuses starts without two ready players. A determined cheater could still lie about their own position; replay verification (stage 3) is the planned answer and is not built.

## Hosting

The test deployment (https://acidracer.mullark.ie, behind basic auth) serves the game and rooms from one origin; see [deployment.md](../deployment.md). In general: `server/wsServer.mjs` attaches the rooms to any Node http server at `/ws`; `npm run server` runs it with the race API. To race over the internet put it on a host with a public address and either serve the game from the same host (the client then connects to `wss://<host>/ws`), build the game with `VITE_RACE_SERVER=wss://your.host/ws`, or add `?server=wss://your.host/ws` to the link. A Cloudflare Durable Object is the planned production adapter for the same `Room` class.

## Files

`src/net/` (protocol.js, clockSync.js, snapshotBuffer.js, netClient.js, session.js, serverUrl.js) · `src/race/onlineRace.js` · `src/ui/menu/onlineScreens.js` · `server/room.js` (the rules) · `server/wsServer.mjs` (the sockets).

## Public lobby

**RACE -> PUBLIC LOBBY** matches strangers (the button shows how many people have the game open). Pick a racer; the client sends `quick` with the library song ids it has, and the server (`server/matchmaking.js`) puts you in the **fullest open public lobby** that races one of those tracks, or opens a new public room on a random one.

* **Nobody is host.** The lobby starts itself `PUBLIC_START_DELAY_MS` (8 s) after two racers are ready; the lobby shows "RACE STARTS IN n". If a racer is still loading when it ends, they watch that race instead of holding it up.
* After the results (`PUBLIC_REMATCH_MS`, 20 s) the room returns to its lobby on a **different track** from its pool, and everyone loads it.
* Someone arriving mid-race joins a different lobby (only lobbies in the lobby phase are matched), or a new one.
* **No chat, no invite link**, and the host-only start, track change and rematch are refused. The room's `public` flag and `startsAt` ride on the `room` message.

Open item: public rooms trust names and times like private ones; with strangers a report/mute or name filter will matter before a public release.

## Lobby chat (private rooms)

A chat box sits under the racer list while a room is in the lobby (and after a race, before the rematch). It is text only.

* Protocol: client `chat { text }`, server `chat { messages: [{ id, name, text, at }] }`. A joiner first receives the recent history as one message with several lines.
* Rules live in the pure `Room.chat`: control characters removed, spaces collapsed, 200 characters at most, one line per 0.6 s per player, only players in the room, 40 lines of history. Lines are kept in memory only and vanish with the room.
* UI: `ui/menu/chatPanel.js`. The lobby is redrawn on every room change, so the panel is built once per session and its element moved into each new lobby, which keeps your half-typed line and focus. Text is inserted with `textContent`, never HTML. Typing in the box does not trigger game hotkeys.
* Not done: chat during the race itself, names or colours per message, moderation or muting.

## Spectators

* A player who joins after the lobby closes (countdown, racing or done) is a **spectator**: `spectator: true` in the room's player list, no grid slot, no ready check, and the server ignores any state, shot or finish from them. A spectator who joins mid-race is sent the `start` message (start instant and slots) so the client can sync. Up to 8 watch beside the 8 racers.
* The lobby shows them **WATCH THE RACE** and a note that they will join the next race. At the rematch every spectator becomes a racer. If the host leaves, a racer takes over.
* Client: `Race` has a spectate mode (`setup.spectate`). The race keeps a hidden stand-in `player` that `OnlineRace.mirrorWatched` copies the followed racer's interpolated state onto, so the camera, HUD and audio need no special cases. The song starts at the right position for someone who arrives late. ◀ ▶ buttons (or the arrow keys) change who you follow; results appear when the server calls them.
* Not done: free camera, following the leader automatically, spectators in chat during the race.
