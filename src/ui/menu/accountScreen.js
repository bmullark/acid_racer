import { el } from '../../util/dom.js';
import { toast } from '../toast.js';
import { getPlayerName, setPlayerName } from './playerName.js';

/** The footer link: SIGN IN, or the name you are signed in as. */
export function accountLink(menu) {
  const { account } = menu.app;
  return el('button', { class: 'foot-link', onclick: () => menu.show('account') }, account.user ? account.user.name.toUpperCase() : 'SIGN IN');
}

/** Sign in or create an account; signed in, who you are and SIGN OUT. */
export function accountScreen(menu) {
  const { account } = menu.app;
  return account.user ? signedIn(menu, account) : signInForm(menu, account);
}

function signedIn(menu, account) {
  const { user } = account;
  return el('div', { class: 'menu-screen account' },
    el('h2', {}, user.name.toUpperCase()),
    el('p', { class: 'blurb' }, user.admin
      ? 'You are an admin. To change a track everyone races: BUILD TRACK, pick the song from LIBRARY, edit it, then SAVE AS DEFAULT. SHIPPED TRACK puts the original back.'
      : 'Signed in.'),
    el('div', { class: 'menu-list' },
      menu.button('SIGN OUT', async () => { await account.signOut(); toast('SIGNED OUT'); menu.show('main'); }),
      menu.button('◀ BACK', () => menu.show('main'))));
}

function signInForm(menu, account) {
  const name = el('input', { class: 'menu-input', maxlength: '24', placeholder: 'NAME', autocomplete: 'username', value: getPlayerName() });
  const password = el('input', { class: 'menu-input', type: 'password', maxlength: '200', placeholder: 'PASSWORD', autocomplete: 'current-password' });
  const error = el('p', { class: 'blurb error' });
  const attempt = (action) => async () => {
    error.textContent = '';
    try {
      await account[action](name.value, password.value);
      if (!getPlayerName()) setPlayerName(account.user.name);
      toast(`SIGNED IN AS ${account.user.name.toUpperCase()}`);
      menu.show('main');
    } catch (e) {
      error.textContent = e.status ? e.message.toUpperCase() : 'COULD NOT REACH THE RACE SERVER';
    }
  };
  password.onkeydown = (e) => { if (e.key === 'Enter') attempt('signIn')(); };
  return el('div', { class: 'menu-screen account' },
    el('h2', {}, 'SIGN IN'),
    el('p', { class: 'blurb' }, 'An account keeps your name. New here? Pick a name and a password (8 characters or more) and press CREATE ACCOUNT.'),
    el('div', { class: 'menu-list' }, name, password, error,
      menu.button('SIGN IN ▶', attempt('signIn'), 'go big'),
      menu.button('CREATE ACCOUNT', attempt('signUp'), 'big'),
      menu.button('◀ BACK', () => menu.show('main'))));
}
