# 035: Accounts on the race server; admins edit the default tracks

Status: accepted; admins and storage changed by [037](037-sqlite-database.md) (admin is now a database flag set with `npm run admin`, data is in SQLite)

## Context

The library's tracks ship as layouts in each song's `song.json`; changing one meant editing the file and redeploying. The owner wanted to edit those tracks in the builder and have everyone race the edit, which needs a way to know who is allowed to. Players also wanted a login.

## Decision

* **Accounts live in the existing race API** (`server/accounts.js`, routes in `server/accountRoutes.js`), in the same store as the races, behind the same five-method style (`getUser`, `putUser`, `getSession`, `putSession`, `deleteSession`). No auth provider, no new dependency.
* **Passwords: PBKDF2-SHA-256 through Web Crypto** (`server/passwords.js`, 210,000 iterations, a random salt each, compared in constant time). Web Crypto rather than Node's `scrypt` so the API still runs unchanged on Cloudflare Workers ([015](015-hosting-and-race-api.md)).
* **Sessions are random 32-byte tokens, stored as their SHA-256**, so a copy of the data file logs nobody in. They last 30 days; logging out deletes one. Five wrong passwords lock a name for a minute (since [045](045-rate-limits.md), only for the address that got them wrong).
* **The token rides in `X-Acid-Session`, not `Authorization`.** The test site is behind nginx basic auth ([030](030-hetzner-test-deployment.md)), which uses `Authorization`; a Bearer token there would replace the site password and nginx would turn the request away.
* **Admin is server configuration, not data**: the names in `ADMIN_USERS`. Nothing in the API can grant it, so there is no privilege-escalation path through the API to defend.
* **An edited default track is a share code** (`share/trackCodec.js`) stored under the song id (`PUT /tracks/:songId`, admin only, validated by rebuilding the `Track` as for published races, and its `songId` must match). Clients fetch `GET /tracks` once on start and `withDefaultTrack` swaps it into the song's `song.json` wherever that is read, so the menu, leagues, online rooms and the builder's LIBRARY all agree. `DELETE` brings the shipped layout back. Without a server, the shipped tracks are raced as before.

## Consequences

* The track length limit for codes went from 12,000 to 20,000 units: since [034](034-race-pace.md) the library's own tracks are up to about 15,000 long, so they could not have been saved as defaults (or published) otherwise.
* Whoever registers a name first owns it, so the admin must register their name before (or as soon as) it is listed in `ADMIN_USERS` (docs/deployment.md).
* Online, every player in a room races the edited track because they all fetch it from the same server; a client that opened the game before an edit still has the old one until it reloads.
* Not done: password reset, rate limiting by IP (done in [045](045-rate-limits.md)), using the account name for leaderboard runs, and pruning expired sessions from the store.

## Alternatives considered

A hosted auth provider (Supabase, Auth0): a dependency and a second service for one admin. Signed stateless tokens (JWT): no logout without a revocation list, and a secret to manage. Committing edited layouts back into `song.json` from the server: the server would need write access to the repo.
