# Online racing

Race people live, on the same track, to the same song, from the same GO. How it works underneath is in [Online architecture](../architecture/online.md).

## Private lobby

1. **RACE → PRIVATE LOBBY → OPEN A ROOM**, then pick a track or a league.
2. Put in your name, pick a racer, and you're in the lobby.
3. **COPY INVITE LINK** and send it to whoever fancies their chances. They open it, put in *their* name, pick a racer and land beside you. They can also type the five-character code under **JOIN WITH A CODE**.
4. Everyone's game loads the track. Once there are two or more racers and they're all READY, the host can start.
5. After the results, the host picks a **REMATCH**, the **NEXT RACE** of a league, or **CHANGE TRACK**. Nobody has to leave.

Up to eight race and eight more can watch. Your name is remembered for next time.

### The link is yours to keep

An invite link carries on working after everyone has gone home. Open it next week and the lobby is there under the same code, on the last track it raced. Whoever arrives first is host. If the host leaves while others are still about, the next racer takes over.

What's kept is the code and the track. Names and chat go when the last person does, and a league starts again from the first race. A link goes stale if it isn't used for a year. See [decision 043](../decisions/043-reusable-lobbies.md).

If your phone locks or you lose signal, you'll be dropped from the room within half a minute. The menu then offers **REJOIN**.

### Leagues

**LEAGUE** races every track in the library, shortest first. **SPRINT LEAGUE** races the three shortest. Points are 10 / 7 / 5 / 3 / 2 / 1 by finishing order. The server keeps the table (`server/roomLeague.js`), so it survives a change of host. Join late and you start on zero; leave and your row stays.

### Chat

There's a chat box under the racers while the room is in the lobby. Lines are capped at 200 characters and one every 0.6 seconds. Someone who joins late gets the last 40. It's inserted as text and never as HTML, so nobody can slip anything in.

The lobby is redrawn whenever the room changes, so `ChatPanel` builds its box once and moves it into each new lobby. Otherwise you'd lose your half-typed slagging every time someone clicked READY.

## Public lobby

**RACE → PUBLIC LOBBY** drops you in with strangers. The server picks the fullest open lobby that's racing a track you have, or opens a new one (`server/matchmaking.js`).

* **Nobody is host.** The race starts by itself 8 seconds after two racers are ready. If you're still loading, you watch that one, so a slow phone doesn't hold everybody up.
* Twenty seconds after the results, it's back to the lobby on a different track.
* There's no chat and no invite link. There's no name filter or report button either, and there should be before it gets busy.

## Watching

Join while a race is on and you're a spectator until the next lobby. **WATCH THE RACE** follows a racer, and ◀ ▶ or the arrow keys switch between them. The song starts where it should for someone arriving late.

Under the hood, a spectator has a hidden stand-in ship that copies whoever they're following (`OnlineRace.mirrorWatched`), so the camera, HUD and audio don't need to know the difference.

## What's different from racing the AI

* No AI, and ships pass through each other. Collisions over a network need one machine to be in charge, and we chose [responsive steering](../decisions/028-live-rooms.md) instead.
* Pints, orbs, hurdles and cones are your own. Everybody gets the full set.
* Drop out mid-race and that race is over for you.

## Hosting

The server attaches rooms to `/ws` beside the race API. The client looks for it on the page's own host when the site is on HTTPS, or at the address in `VITE_RACE_SERVER` if you set one at build time.

While developing, `?server=ws://192.168.1.20:8787/ws` on the address points the game at another machine. This **only works on a local page**, and for good reason: the client sends its login token to that server, so on the live site a doctored link could have walked off with someone's account.

## Files

`src/net/` (protocol, clock, snapshots, session) · `src/race/onlineRace.js` · `src/ui/menu/onlineScreens.js` and `chatPanel.js` · `server/room.js` (the rules) · `server/wsServer.mjs` (the sockets) · `server/lobbies.js` (remembered links) · `server/matchmaking.js` · `server/roomLeague.js`
