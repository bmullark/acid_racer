import { nameKey } from './accounts.js';

/**
 * What `npm run admin` does, kept apart from the command line so it can be tested.
 *
 *   grant <name>     make an account an admin (it can edit the default tracks)
 *   revoke <name>    take that away
 *   list             every account, admins marked
 *   backup <file>    copy the database to a file (safe while the server runs)
 *
 * Returns the lines to print; throws an Error with a user-facing message.
 */
export async function runAdminCommand(store, [command, arg]) {
  switch (command) {
    case 'grant':
    case 'revoke': {
      if (!arg) throw new Error(`usage: npm run admin -- ${command} <name>`);
      const user = await store.getUser(nameKey(arg));
      if (!user) throw new Error(`no account called "${arg}": create it in the game first (SIGN IN, then CREATE ACCOUNT)`);
      await store.setAdmin(user.key, command === 'grant');
      return [`${user.name} is ${command === 'grant' ? 'now an admin' : 'no longer an admin'}`];
    }
    case 'list': {
      const users = await store.listUsers();
      if (!users.length) return ['no accounts yet'];
      return users.map((u) => `${u.admin ? '★ ' : '  '}${u.name}  (since ${new Date(u.createdAt).toISOString().slice(0, 10)})`);
    }
    case 'backup': {
      if (!arg) throw new Error('usage: npm run admin -- backup <file>');
      await store.backup(arg);
      return [`backed up to ${arg}`];
    }
    default:
      throw new Error('usage: npm run admin -- grant <name> | revoke <name> | list | backup <file>');
  }
}
