# Deployment (Hetzner)

Live test site: **https://acidracer.mullark.ie** (basic auth, user `racer`; the songs are unreleased music).
**https://acidracer.ie** is the same site under its own name (see [acidracer.ie](#acidracerie) below).
It shares the Hetzner box with indy-kitty, the wedding site and n8n.

| Piece | Where |
|-------|-------|
| Static game (`dist/`) | nginx, `/var/www/acidracer/dist` |
| Race API + live rooms | PM2 app `acidracer`, `server/dev.mjs` on 127.0.0.1:3200 |
| `/api/`, `/ws` | nginx proxies to :3200 (WebSocket upgrade headers on `/ws`) |
| nginx site | `deploy/nginx.conf` → `/etc/nginx/sites-available/acidracer` |
| nginx site (acidracer.ie) | `deploy/nginx-acidracer-ie.conf` → `/etc/nginx/sites-available/acidracer-ie` |
| Password | `/etc/nginx/acidracer.htpasswd` |
| AI / TDM opt-out | `tdm-reservation` header in `deploy/nginx.conf`; `robots.txt` and `.well-known/tdmrep.json` ship in `dist/` ([decision 032](decisions/032-music-licence.md)) |

The client picks `wss://<host>/ws` automatically on https, so no build setting is needed.

## Release
`./deploy/deploy.sh` builds, rsyncs `dist server src deploy`, runs `npm ci --omit=dev`, reloads PM2.
It never touches `server/dev-data.json` (saved races). `src/` ships because the server shares sim and protocol code.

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
Accounts are stored in `server/dev-data.json` alongside the races. Who is an **admin** (may change the default tracks for everyone) is set on the server only, by name, in the `ADMIN_USERS` environment variable (comma-separated). Set it in `env` in `deploy/ecosystem.config.cjs` **in the repo** (deploy.sh overwrites the server's copy), e.g. `ADMIN_USERS: 'yourname'`, and deploy (`deploy.sh` reloads PM2 with `--update-env`, so the new value takes effect).

**Create the account first** (SIGN IN on the landing page, then CREATE ACCOUNT): whoever registers a name owns it, so register your admin name before listing it (or as soon as you deploy). Locally: `ADMIN_USERS=yourname npm run server`.

The session token travels in an `X-Acid-Session` header, not `Authorization`, because the basic auth in front of the site uses `Authorization`. nginx passes it through unchanged.

## Known limits
Rooms live in server memory (a restart ends races); saved races, accounts and edited default tracks are one JSON file (`/var/www/acidracer/server/dev-data.json`: back it up, e.g. `scp root@128.140.106.197:/var/www/acidracer/server/dev-data.json .`).
