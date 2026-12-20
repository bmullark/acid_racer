# Deployment (Hetzner)

Live test site: **https://acidracer.mullark.ie** (basic auth, user `racer`; the songs are unreleased music).
**https://acidracer.ie** is the same site under its own name (see [acidracer.ie](#acidracerie) below).
It shares the Hetzner box with indy-kitty, the wedding site and n8n.

| Piece | Where |
|-------|-------|
| Static game (`dist/`) | nginx, `/var/www/acidracer/dist` |
| Race API + live rooms | PM2 app `acidracer`, `server/dev.mjs` on 127.0.0.1:3200 |
| Database (users, races, default tracks) | SQLite, `/var/lib/acidracer/acidracer.db` (`DATA_DIR`; [decision 037](decisions/037-sqlite-database.md)) |
| `/api/`, `/ws` | nginx proxies to :3200 (WebSocket upgrade headers on `/ws`) |
| nginx site | `deploy/nginx.conf` → `/etc/nginx/sites-available/acidracer` |
| nginx site (acidracer.ie) | `deploy/nginx-acidracer-ie.conf` → `/etc/nginx/sites-available/acidracer-ie` |
| Password | `/etc/nginx/acidracer.htpasswd` |
| AI / TDM opt-out | `tdm-reservation` header in `deploy/nginx.conf`; `robots.txt` and `.well-known/tdmrep.json` ship in `dist/` ([decision 032](decisions/032-music-licence.md)) |

The client picks `wss://<host>/ws` automatically on https, so no build setting is needed.

## Release
`./deploy/deploy.sh` builds, rsyncs `dist server src deploy`, runs `npm ci --omit=dev`, reloads PM2.
It never touches the database: it lives in `/var/lib/acidracer`, outside the folder `deploy.sh` syncs (the script only makes sure the folder exists). `src/` ships because the server shares sim and protocol code.

## First-time setup (done once)
1. A record `acidracer.mullark.ie` → server IP.
2. `printf 'racer:%s\n' "$(openssl passwd -apr1 PASSWORD)" > /etc/nginx/acidracer.htpasswd` (chgrp www-data, mode 640).
3. Copy `deploy/nginx.conf` to sites-available, symlink to sites-enabled, `nginx -t`, reload.
4. `./deploy/deploy.sh`, then `certbot --nginx -d acidracer.mullark.ie --redirect`.

Change the password: rewrite the htpasswd file (step 2). No reload needed.

## acidracer.ie
The same `dist/` and the same PM2 app serve both names, so accounts, rooms and edited default tracks are shared. One-time setup:

1. **DNS** at the registrar: `A` records for `acidracer.ie` and `www.acidracer.ie` → `128.140.106.197`. Check from your machine with `dig +short acidracer.ie` and `dig +short www.acidracer.ie` (both must print the IP before step 4).
2. **nginx**: `scp deploy/nginx-acidracer-ie.conf root@128.140.106.197:/etc/nginx/sites-available/acidracer-ie`, then on the server `ln -s /etc/nginx/sites-available/acidracer-ie /etc/nginx/sites-enabled/`, `nginx -t && systemctl reload nginx`.
3. Check `http://acidracer.ie` asks for the password and loads the game.
4. **HTTPS**: `certbot --nginx -d acidracer.ie -d www.acidracer.ie --redirect`. Then `https://acidracer.ie` should load, and the game's online count / rooms should work (the client picks `wss://acidracer.ie/ws` itself).

**Going public** (no password): only once the music may be public ([decision 032](decisions/032-music-licence.md), and 030's note on removing the songs or licensing them). Delete the `auth_basic`, `auth_basic_user_file` and `X-Robots-Tag` lines from `deploy/nginx-acidracer-ie.conf`, copy it up again, `nginx -t && systemctl reload nginx`. The certbot-added 443 block lives in the same file on the server, so edit the server's copy (or re-run certbot after copying). `acidracer.mullark.ie` stays private.

## Admins
An **admin** may change the default tracks for everyone. It is a flag on the account in the database, set only from the server's shell, never in the repo or through the website:

1. Create the account in the game (SIGN IN, then CREATE ACCOUNT).
2. On the server: `cd /var/www/acidracer && DATA_DIR=/var/lib/acidracer npm run admin -- grant <name>`.

It takes effect at once (no restart, no new login). `revoke <name>` takes it away; `list` shows every account, admins starred. Locally the same commands work without `DATA_DIR` (the database is `server/data/acidracer.db`).

## Database
* SQLite in `/var/lib/acidracer/acidracer.db` (WAL mode: the `-wal` / `-shm` files beside it are part of it). The schema migrates itself on start (`server/sqliteStore.js`).
* **First start after upgrading** from the JSON file: if the database is empty, `server/dev-data.json` is imported (races, times, accounts with their passwords, sessions, edited tracks) and renamed `dev-data.json.imported`, kept as a backup. Nobody is an admin after the import: grant yourself again.
* **Backup**, safe while the server runs: `DATA_DIR=/var/lib/acidracer npm run admin -- backup /root/acidracer-$(date +%F).db`, then copy it home with `scp`. A nightly cron line: `0 4 * * * cd /var/www/acidracer && DATA_DIR=/var/lib/acidracer npm run -s admin -- backup /root/backups/acidracer-$(date +\%F).db`.
* **Restore**: `pm2 stop acidracer`, copy the backup over `acidracer.db` (delete the `-wal` / `-shm` files), `pm2 start acidracer`.

The session token travels in an `X-Acid-Session` header, not `Authorization`, because the basic auth in front of the site uses `Authorization`. nginx passes it through unchanged.

## Known limits
Rooms live in server memory (a restart ends races); saved races, accounts and edited default tracks are one SQLite file on one box (back it up, above).
