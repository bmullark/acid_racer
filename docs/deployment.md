# Deployment

The game lives at **https://acidracer.ie**, with **https://acidracer.mullark.ie** as a second name for the same site. It runs on one small Hetzner box that it shares with a few other apps, so it's expected to mind its manners.

| Piece | Where |
|---|---|
| The game (`dist/`) | nginx, from `/var/www/acidracer/dist` |
| Race API and live rooms | PM2 app `acidracer`: `server/dev.mjs` on 127.0.0.1:3200 |
| `/api/` and `/ws` | nginx passes both to :3200, with the upgrade headers on `/ws` |
| Database | SQLite, `/var/lib/acidracer/acidracer.db` ([037](decisions/037-sqlite-database.md)) |
| nginx sites | `deploy/nginx-acidracer-ie.conf` and `deploy/nginx.conf` |
| AI and data-mining opt-out | A `tdm-reservation` header, `robots.txt` and `.well-known/tdmrep.json` ([032](decisions/032-music-licence.md)) |

Both names share the same files and the same server, so accounts, rooms and edited tracks are common to the two.

## Releasing

```bash
./deploy/deploy.sh
```

It builds, copies everything over, installs the server's dependencies and reloads PM2. Tell it where to go with `SERVER=user@host`, or put that one line in `deploy/server`, which git ignores.

It never touches the database, which lives outside the folder being synced. New tables are added by the server itself when it starts. A release does end any race in progress, so have a look before you leap. Private lobby links survive it.

**`better-sqlite3` is pinned to 11.10.0.** The box runs Node 20, newer versions only ship ready-made builds for Node 22 and up, and there's no compiler on the server. Unpin it when the box moves up.

## Setting up from scratch

1. **DNS:** point `A` records for the name (and its `www`) at the server. Check with `dig +short <name>`.
2. **nginx:** copy the site file to `/etc/nginx/sites-available/`, link it into `sites-enabled/`, then run `nginx -t && systemctl reload nginx`.
3. **The app:** `./deploy/deploy.sh`.
4. **HTTPS:** `certbot --nginx -d <name> --redirect`.

**Changing nginx later:** certbot adds the HTTPS block to the server's own copy of the file. Edit that copy in place. If you copy the repo's version over it, HTTPS goes with it.

**Keep `access_log off`** in the HTTPS block too. The [privacy page](features/analytics.md) tells people we don't hold on to IP addresses, and nginx logs them by default.

**Keep `X-Forwarded-For`** in both the `/api/` and `/ws` blocks. The [rate limits](decisions/045-rate-limits.md) go by address, and without that line the server only sees nginx, so it lets everyone through.

## Admins

An admin can change the default tracks for everyone and see the [visitor numbers](features/analytics.md). It's a flag in the database that can only be set from the server's own shell. There's no way to do it through the website, on purpose.

```bash
cd /var/www/acidracer
export DATA_DIR=/var/lib/acidracer
npm run admin -- grant <name>      # they need an account in the game first
npm run admin -- revoke <name>
npm run admin -- list
npm run admin -- stats 7           # visitors over the last seven days
npm run admin -- backup <file>
```

Changes take effect straight away. Leave out `DATA_DIR` and the same commands work on your local database in `server/data/`.

## Backups

`backup` is safe to run while people are playing. As a nightly cron job:

```
0 4 * * * cd /var/www/acidracer && DATA_DIR=/var/lib/acidracer npm run -s admin -- backup /root/backups/acidracer-$(date +\%F).db
```

Copy one off the box now and again. A backup sitting beside the thing it's backing up is only half a backup.

To restore: `pm2 stop acidracer`, copy the backup over `acidracer.db`, delete the `-wal` and `-shm` files beside it, then `pm2 start acidracer`.

## Known limits

It's one box. Live rooms are held in memory, so a restart ends whatever's being raced. That suits the size of the thing for now.
