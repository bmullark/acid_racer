#!/usr/bin/env node
/**
 * Local development server: the race API (node:http around server/api.js, data in SQLite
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

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS).end(); return; }
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const headers = req.headers[SESSION_HEADER] ? { [SESSION_HEADER]: req.headers[SESSION_HEADER] } : {};
  const response = await api(new Request(`http://localhost:${port}${req.url}`, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body }));
  res.writeHead(response.status, { ...Object.fromEntries(response.headers), ...CORS });
  res.end(Buffer.from(await response.arrayBuffer()));
});
attachRooms(server);
server.listen(port, host, () => console.log(`race API on http://localhost:${port}  ·  live rooms on ws://localhost:${port}/ws  ·  data in ${dataDir()}`));
