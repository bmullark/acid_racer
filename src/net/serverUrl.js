/** This computer or the local network: where the game is developed, never where it is published. */
const LOCAL_HOST = /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[\w-]+\.local)$/;

/**
 * The `?server=` override, on a local page only. The account's session token goes to this server, so on the
 * published site a link with someone else's address in it would hand them the account of whoever opened it.
 */
const serverOverride = (location) => (LOCAL_HOST.test(location.hostname) ? new URLSearchParams(location.search).get('server') : null);

/**
 * Where the live-race server is: `?server=ws://host:port/ws` in the page URL (local pages only), else the build's
 * VITE_RACE_SERVER, else the page's own host on port 8787 (the dev server; `npm run server`).
 */
export function raceServerUrl(location = window.location, env = import.meta.env) {
  const override = serverOverride(location);
  if (override && /^wss?:\/\/[\w.:-]+(\/[\w./-]*)?$/.test(override)) return override;
  if (env && env.VITE_RACE_SERVER) return env.VITE_RACE_SERVER;
  const secure = location.protocol === 'https:';
  return `${secure ? 'wss' : 'ws'}://${location.hostname}${secure ? '' : ':8787'}/ws`;
}

/** The `#room=CODE` in a URL hash, or null. */
export const roomCodeFromHash = (hash) => /[#&]room=([A-Za-z0-9]{3,8})/.exec(hash || '')?.[1]?.toUpperCase() ?? null;

/** A link that opens the game and offers to join a room. */
export function roomLink(location, code) {
  const server = serverOverride(location);
  return `${location.origin}${location.pathname}${server ? `?server=${encodeURIComponent(server)}` : ''}#room=${code}`;
}

/** The REST API lives on the same server as the rooms: ws://host:8787/ws -> http://host:8787/api. */
export const apiUrl = (wsUrl) => wsUrl.replace(/^ws/, 'http').replace(/\/ws$/, '') + '/api';

/** The presence heartbeat: http://host:8787/api/presence. */
export const presenceUrl = (wsUrl) => apiUrl(wsUrl) + '/presence';
