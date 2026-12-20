#!/usr/bin/env bash
# Build locally, copy the game + server to the Hetzner box, install production deps, restart.
# Never touches the database (/var/lib/acidracer, outside the app folder) or the old server/dev-data.json*.
#
#   ./deploy/deploy.sh                  # uses root@128.140.106.197
#   SERVER=deploy@1.2.3.4 ./deploy/deploy.sh
# First time only: see docs/deployment.md (nginx site, basic-auth password, certbot).
set -euo pipefail

SERVER="${SERVER:-root@128.140.106.197}"
APP_DIR=/var/www/acidracer

cd "$(dirname "$0")/.."

echo "→ Building"
npm run build

echo "→ Uploading to $SERVER:$APP_DIR"
ssh "$SERVER" "mkdir -p $APP_DIR /var/lib/acidracer"
rsync -az --delete --exclude node_modules --exclude 'dev-data.json*' --exclude data --exclude '.DS_Store' \
  package.json package-lock.json dist server src deploy "$SERVER:$APP_DIR/"

echo "→ Installing dependencies and restarting"
ssh "$SERVER" "cd $APP_DIR && npm ci --omit=dev && pm2 startOrReload deploy/ecosystem.config.cjs --update-env && pm2 save"

echo "✓ Deployed"
