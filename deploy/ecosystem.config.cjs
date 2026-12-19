// PM2 process for the race API + live rooms. nginx proxies /api and /ws to it (deploy/nginx.conf).
module.exports = {
  apps: [{
    name: 'acidracer',
    script: 'server/dev.mjs',
    cwd: '/var/www/acidracer',
    // ADMIN_USERS: account names (comma-separated) that may edit the default tracks. Set it here, in the repo:
    // deploy.sh copies this file over the server's copy on every release. Register the name in the game first.
    env: { PORT: 3200, HOST: '127.0.0.1', NODE_ENV: 'production', ADMIN_USERS: '' },
    autorestart: true,
    max_memory_restart: '300M',
    time: true,
  }],
};
