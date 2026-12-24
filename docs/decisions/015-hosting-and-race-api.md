# 015. Static hosting for the game; a web-standard race API; audio never hosted

**Status:** Accepted (API started)

## Context

The game needed somewhere to live, and a way to share tracks and race other people, without signing up for more server than it's worth.

## Decision

The game is a static Vite build on any CDN. A thin race API (`server/api.js`) is written against web-standard `Request`/`Response`, so the same file runs on Node (`server/dev.mjs`) and on Cloudflare Workers. Storage is behind a small store interface (`MemoryStore`; since [037](037-sqlite-database.md) `SqliteStore` replaced the JSON `FileStore`; a D1 adapter is next). A published race is **content-addressed**: its id is the first 12 hex characters of the SHA-256 of its share code, so publishing is idempotent and links are permanent. The server validates a submission the way the browser would: decode it, rebuild the `Track`, enforce limits, clean the name. Songs are referenced by id plus a content hash of the mix; the audio is never uploaded: the host serves it or the player supplies the file.

## Consequences

* Built and tested: publish, fetch (counts a play), browse, submit run, leaderboard.
* Not built: accounts, rate limiting, the in-game publish/browse UI, a real database adapter, and run verification (times are stored `verified: false`).
* Cloudflare is the planned host because Pages, Workers, Durable Objects and D1 sit in one account. Supabase is the alternative if SQL and auth are preferred.

## Alternatives considered

Server-rendered app; hosting audio for users (a rights problem); user-uploaded arbitrary tracks without server-side validation.
