#!/usr/bin/env node
/**
 * The server, in development and in production: the race API (node:http around server/api.js, data in SQLite
 * under DATA_DIR, server/openStore.js) and the live head-to-head rooms (WebSocket at /ws, server/wsServer.mjs). `npm run server` (port 8787, or PORT).
 */
import http from 'node:http';
import { createApi } from './api.js';
import { openStore, dataDir } from './openStore.js';
import { createHttpHandler } from './httpHandler.js';
import { RateLimiter } from './rateLimit.js';
import { attachRooms } from './wsServer.mjs';

const PRUNE_MS = 60_000;

const { store } = await openStore();               // SQLite in DATA_DIR (docs/decisions/037-sqlite-database.md)
const limits = new RateLimiter();
const port = Number(process.env.PORT) || 8787;
const host = process.env.HOST || undefined;                       // deploy/ binds to 127.0.0.1 behind nginx

const server = http.createServer(createHttpHandler(createApi(store, { limits })));
attachRooms(server, { store, limits });
setInterval(() => limits.prune(), PRUNE_MS).unref();              // nobody's address is kept longer than its limit needs
server.listen(port, host, () => console.log(`race API on http://localhost:${port}  ·  live rooms on ws://localhost:${port}/ws  ·  data in ${dataDir()}`));
