#!/usr/bin/env node
/**
 * Manage accounts from the server's shell (never through the API): `npm run admin -- grant <name>`.
 * Uses the same database as the running server (DATA_DIR); safe to run while it is up. See server/adminCommands.js.
 */
import { openStore } from './openStore.js';
import { runAdminCommand } from './adminCommands.js';

const { store } = await openStore();
try {
  for (const line of await runAdminCommand(store, process.argv.slice(2))) console.log(line);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  store.close();
}
