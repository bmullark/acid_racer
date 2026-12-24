#!/usr/bin/env bash
# Build locally, copy the game + server to the Hetzner box, install production deps, restart.
# Never touches the database (/var/lib/acidracer, outside the app folder) or the old server/dev-data.json*.
#
#   SERVER=user@host ./deploy/deploy.sh
#   ./deploy/deploy.sh                  # uses the address in deploy/server (one line, user@host; kept out of git)
# First time only: see docs/deployment.md (nginx site, certbot).
set -euo pipefail

cd "$(dirname "$0")/.."
SERVER="${SERVER:-$(cat deploy/server 2>/dev/null || true)}"
: "${SERVER:?say where to deploy: SERVER=user@host, or put user@host in deploy/server}"
APP_DIR=/var/www/acidracer

echo "→ Building"
npm run build

echo "→ Uploading to $SERVER:$APP_DIR"
ssh "$SERVER" "mkdir -p $APP_DIR /var/lib/acidracer"
rsync -az --delete --exclude node_modules --exclude 'dev-data.json*' --exclude data --exclude /deploy/server --exclude '.DS_Store' \
  package.json package-lock.json dist server src deploy "$SERVER:$APP_DIR/"

echo "→ Installing dependencies and restarting"
ssh "$SERVER" "cd $APP_DIR && npm ci --omit=dev && pm2 startOrReload deploy/ecosystem.config.cjs --update-env && pm2 save"

echo "✓ Deployed"
