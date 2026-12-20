// PM2 process for the race API + live rooms. nginx proxies /api and /ws to it (deploy/nginx.conf).
module.exports = {
  apps: [{
    name: 'acidracer',
    script: 'server/dev.mjs',
    cwd: '/var/www/acidracer',
    // DATA_DIR: the SQLite database, outside the folder deploy.sh syncs. Admins are set there with
    // `npm run admin -- grant <name>` (docs/deployment.md), not here.
    env: { PORT: 3200, HOST: '127.0.0.1', NODE_ENV: 'production', DATA_DIR: '/var/lib/acidracer' },
    autorestart: true,
    max_memory_restart: '300M',
    time: true,
  }],
};
