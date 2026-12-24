# 030. Test deployment on the existing Hetzner box, behind basic auth

**Status:** Accepted; the password was dropped in [039](039-open-site-accounts-for-saving.md)

## Context

Live rooms need a server friends can reach. There was already a Hetzner box with nginx, PM2, certbot and Node 20 running a few other sites, with room to spare.

## Decision

Host at `acidracer.mullark.ie` the same way as the other sites: one nginx server block serves `dist/` and proxies `/api/` and `/ws` (with WebSocket upgrade headers) to a PM2 process running `server/dev.mjs` on 127.0.0.1:3200. Game and server share one origin, so the client's default `wss://<host>/ws` works with no build setting. The whole site sits behind nginx basic auth, because the build contains the owner's unreleased songs. Releases are `./deploy/deploy.sh` (build, rsync, `npm ci --omit=dev`, PM2 reload); `src/` ships too because the server imports the shared sim and protocol code.

## Consequences

* Zero extra cost, ten minutes of setup, same operational habits as the other apps.
* Rooms are in memory and races are one JSON file: fine for a test, not for production. The Durable Object adapter in the roadmap remains the real plan ([029](029-transport-independent-rooms.md)).
* Friends need the shared password. Before any public release the songs must be removed or licensed, and auth replaced.
* The password lives only on the server, never in the repo.
