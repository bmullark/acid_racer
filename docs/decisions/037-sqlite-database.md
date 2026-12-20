# 037: SQLite (better-sqlite3) for users, races and default tracks; admin is a flag set on the server

Status: accepted (replaces the JSON data file, and the `ADMIN_USERS` setting of [035](035-accounts.md))

## Context

Accounts ([035](035-accounts.md)) went into the same JSON file as the saved races (`server/dev-data.json`), rewritten whole after every change, and who was an admin came from `ADMIN_USERS` in `deploy/ecosystem.config.cjs`. That put an account name in the repo, made each deploy (which copies that file to the server) the way to change it, and kept user data inside the app folder that `deploy.sh` syncs with `rsync --delete`, protected only by an exclude pattern.

## Decision

* **One SQLite database** (`server/sqliteStore.js`) holds races, runs, users, sessions and the edited default tracks. It implements the same store interface as `MemoryStore`, so the API (`server/api.js`, `accounts.js`, `defaultTracks.js`) did not change, and it would also port to Cloudflare D1, which is SQLite ([015](015-hosting-and-race-api.md)).
* **better-sqlite3** is the driver. It is synchronous, fast, needs no database service, runs on the server's Node 20, and installs a prebuilt binary, so the box needs no compiler. It is a server-only dependency: nothing under `src/` imports it, so the game bundle is unchanged.
* **The database lives outside the app folder**: `DATA_DIR` (production `/var/lib/acidracer`, set in the PM2 config; locally `server/data/`, gitignored). A deploy cannot overwrite or delete it.
* **Admin is a column on the user** (`users.admin`), changed only with a command run on the server: `npm run admin -- grant <name>` / `revoke <name>` / `list`. The API still has no way to grant it. WAL mode lets the command write while the server is running, and the server reads the flag on every request, so a grant takes effect immediately.
* **The schema is versioned** with SQLite's `user_version`; `migrate()` applies the steps the file has not had yet, in order.
* **The old JSON file is imported once**: on start, if the database is empty and `server/dev-data.json` exists, its races, runs, users, sessions and default tracks are copied in and the file is renamed `dev-data.json.imported` (kept as a backup).
* **Backups** are `npm run admin -- backup <file>` (SQLite's online backup, safe while the server runs).
* `MemoryStore` stays for the tests; the JSON `FileStore` is gone.

## Consequences

* One more dependency, on the server only, against the "no runtime dependencies besides three.js" rule: asked for (a real database), and the alternatives were worse (below).
* Expired sessions are deleted whenever a new one is created; the JSON file only grew.
* `ADMIN_USERS` no longer exists: after deploying, grant yourself once on the server (docs/deployment.md).

## Alternatives considered

* **Node's built-in `node:sqlite`**: no dependency, but it needs Node 22.13 or later. The Hetzner box runs Node 20 for several other apps (indy-kitty, the wedding site, n8n), so it meant upgrading Node under them or running a second Node just for this app.
* **PostgreSQL**: another service to install, secure and back up, plus the `pg` dependency, for a game with a handful of users.
* **Keeping the JSON file and moving it out of the app folder**: it fixes the deploy risk, but not rewriting the whole file on every change or admins in config.
