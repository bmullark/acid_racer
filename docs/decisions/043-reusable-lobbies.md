# 043. A private lobby's link keeps working after everyone has left

**Status:** Accepted

## Context

A room was deleted the moment it emptied. That sounds reasonable until you watch someone use it: they open a lobby on their phone, copy the link, and switch to WhatsApp to send it. The phone suspends the page, the socket drops, the room is gone, and their friend taps a link to nothing. Groups also wanted one link they could keep and use every week.

## Decision

* **The room still closes when it empties, but its code and track are remembered** (`server/lobbies.js`, the `lobbies` table). Joining a remembered code opens a fresh room under it, on the track it last raced. A league starts over.
* **Whoever arrives first is host.** Nobody owns a lobby, which saves needing an account to open one.
* **Names and chat are not kept.** They belong to the people who were there.
* **Codes are kept for a year after they were last used**, up to 5,000 of them, and a new room never takes a remembered code.
* **A code we never gave out is still refused**, so a typo gets an error and not an empty room to sit in.
* **Silent connections are dropped.** The server pings every socket every 15 seconds and closes one that misses a reply. Otherwise a sleeping phone stays on as host, and nobody else can start the race.
* **If you drop out, the menu offers you the way back in.**

## Consequences

* Links survive deploys and restarts, because the code is in the database.
* Joining may now wait on a lookup, so `enter()` in `server/wsServer.mjs` checks again that the player is still there and that nobody else reopened the room in the meantime.
* A returning host may find a friend in the chair. The friend can start the race, so it hasn't been worth solving.

## Alternatives considered

Keeping the empty room in memory for a few minutes: simpler, but it dies with every deploy and does nothing for next week. Opening a room for any code at all: no storage, but every typo becomes a lonely lobby.
