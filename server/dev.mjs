#!/usr/bin/env node
/**
 * The server, in development and in production: the race API (node:http around server/api.js, data in SQLite
 * under DATA_DIR, server/openStore.js) and the live head-to-head rooms (WebSocket at /ws, server/wsServer.mjs). `npm run server` (port 8787, or PORT).
 */
import http from 'node:http';
import { createApi } from './api.js';
import { openStore, dataDir } from './openStore.js';
import { SESSION_HEADER } from './accounts.js';
import { attachRooms } from './wsServer.mjs';

const { store } = await openStore();               // SQLite in DATA_DIR (docs/decisions/037-sqlite-database.md)
const api = createApi(store);
const port = Number(process.env.PORT) || 8787;
const host = process.env.HOST || undefined;                       // deploy/ binds to 127.0.0.1 behind nginx
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': `content-type,${SESSION_HEADER}`, 'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS' };

const MAX_BODY_BYTES = 64 * 1024;                                 // the biggest thing anyone sends is a share code

/** Who is calling. Behind nginx the socket is nginx itself, and the last X-Forwarded-For entry is the one it added (earlier ones are the caller's word). */
const clientOf = (req) => ({
  ip: req.headers['x-forwarded-for']?.split(',').pop().trim() || req.socket.remoteAddress,
  userAgent: req.headers['user-agent'] || '',
});

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS).end(); return; }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) { res.writeHead(413, { ...CORS, connection: 'close' }).end(); return; }
    chunks.push(chunk);
  }
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const headers = req.headers[SESSION_HEADER] ? { [SESSION_HEADER]: req.headers[SESSION_HEADER] } : {};
  const response = await api(new Request(`http://localhost:${port}${req.url}`, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body }), clientOf(req));
  res.writeHead(response.status, { ...Object.fromEntries(response.headers), ...CORS });
  res.end(Buffer.from(await response.arrayBuffer()));
});
attachRooms(server, { store });
server.listen(port, host, () => console.log(`race API on http://localhost:${port}  ·  live rooms on ws://localhost:${port}/ws  ·  data in ${dataDir()}`));
