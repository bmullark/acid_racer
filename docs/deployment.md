# Deployment (Hetzner)

Live test site: **https://acidracer.mullark.ie** (basic auth, user `racer`; the songs are unreleased music).
It shares the Hetzner box with indy-kitty, the wedding site and n8n.

| Piece | Where |
|-------|-------|
| Static game (`dist/`) | nginx, `/var/www/acidracer/dist` |
| Race API + live rooms | PM2 app `acidracer`, `server/dev.mjs` on 127.0.0.1:3200 |
| `/api/`, `/ws` | nginx proxies to :3200 (WebSocket upgrade headers on `/ws`) |
| nginx site | `deploy/nginx.conf` → `/etc/nginx/sites-available/acidracer` |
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

## Known limits
Rooms live in server memory (a restart ends races); saved races are one JSON file; no per-user accounts.
