# 045. Rate limits by address, and no doors left open

**Status:** Accepted

## Context

Anyone could sign up sixty times a second, or open lobbies until the 5,000 we remember were all theirs and everybody's saved links were gone. Five wrong passwords locked a name for everyone, its owner included, so a stranger could keep an admin out for as long as they could be bothered. The race API took published tracks and times from anyone, though nothing in the game uses it. And an odd enough request, or an upload cut off halfway, stopped the server and every race on it.

## Decision

* **Each address gets an allowance** for API calls, sign-ups, logins, connections, lobbies opened and codes tried. The numbers are in `server/rateLimit.js`. They're generous, because a school or a pub full of racers is one address.
* **Wrong passwords are counted per name and address.** The guesser is locked out and the owner isn't.
* **The `/races` routes are off** (`publishing` in `createApi`) until the game has a use for them.
* **Counts live in memory**, and an address is forgotten within a minute or so of its window ending, an hour at most. The privacy page says so.
* **An address we can't see isn't limited.** Loopback means development, or an nginx that isn't sending `X-Forwarded-For`. Limiting it would treat every player as one person and lock the lot of them out.
* **An IPv6 /64 counts as one address**, as that's what one customer is given.
* **Nothing a caller sends can end the process.** `server/httpHandler.js` turns bad requests into error replies.

## Consequences

* nginx has to send `X-Forwarded-For` on `/ws` as well as `/api/`, or the lobby limits do nothing.
* A restart forgets the counts.
* Someone with many addresses gets many allowances. This stops a bored person with a script, not a botnet.
* A guesser spread over many addresses also gets five tries a minute from each. Long passwords are the answer to that one.

## Alternatives considered

* **nginx's `limit_req`:** sound, but it can't see inside a WebSocket or tell a login from a presence ping, and its settings live in files we edit by hand on the server.
* **A library:** a dependency for forty lines.
