import { el } from '../../util/dom.js';
import { toast } from '../toast.js';
import { authForm } from '../auth/authForms.js';

/** The landing page's quiet account link: LOG IN, or the name you are logged in as. */
export function accountLink(menu) {
  const { account } = menu.app;
  return account.user
    ? el('button', { class: 'foot-link account-name', onclick: () => menu.show('account') }, `● ${account.user.name.toUpperCase()}`)
    : el('button', { class: 'foot-link', onclick: () => menu.show('login') }, 'LOG IN');
}

const formScreen = (kind) => (menu) => el('div', { class: 'menu-screen account' },
  authForm(kind, menu.app.account, {
    done: () => menu.show('main'),
    switchTo: (k) => menu.show(k),
    cancel: () => menu.show('main'),
  }));

export const loginScreen = formScreen('login');
export const signupScreen = formScreen('signup');

/** Logged in: who you are and LOG OUT. Logged out it is the login form. */
export function accountScreen(menu) {
  const { account } = menu.app;
  if (!account.user) return loginScreen(menu);
  const { user } = account;
  return el('div', { class: 'menu-screen account' },
    el('h2', {}, user.name.toUpperCase()),
    el('p', { class: 'blurb' }, user.admin
      ? 'You are an admin. To change a track everyone races: BUILD TRACK, pick the song from LIBRARY, edit it, then SAVE AS DEFAULT. SHIPPED TRACK puts the original back.'
      : 'Logged in.'),
    el('div', { class: 'menu-list' },
      user.admin ? menu.button('SITE STATS', () => menu.show('stats'), 'go') : null,
      menu.button('LOG OUT', async () => { await account.signOut(); toast('LOGGED OUT'); menu.show('main'); }),
      menu.button('◀ BACK', () => menu.show('main'))));
}
