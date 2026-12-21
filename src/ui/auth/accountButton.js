import { $, el, setHidden } from '../../util/dom.js';
import { toast } from '../toast.js';
import { authForm } from './authForms.js';

/**
 * The builder's top-right account button: LOG IN opens the login / signup dialog over the builder;
 * logged in it shows your name and opens a small menu with LOG OUT. Follows account.watch().
 */
export function bindAccountButton(app) {
  const { account } = app;
  const button = $('btn-account');
  const menu = el('div', { class: 'account-menu panel hidden' },
    el('button', { onclick: async () => { hideMenu(); await account.signOut(); toast('LOGGED OUT'); } }, 'LOG OUT'));
  document.body.append(menu);
  const hideMenu = () => setHidden(menu, true);

  const render = (user) => {
    button.textContent = user ? `● ${user.name.toUpperCase()}` : 'LOG IN';
    button.title = user ? 'Your account' : 'Log in to save and share tracks';
    button.classList.toggle('signed-in', !!user);
    if (!user) hideMenu();
  };
  account.watch(render);
  render(account.user);

  button.onclick = (e) => {
    e.stopPropagation();
    if (!account.user) { openAuthDialog(account); return; }
    const r = button.getBoundingClientRect();
    menu.style.top = `${r.bottom + 6}px`;
    menu.style.right = `${window.innerWidth - r.right}px`;
    setHidden(menu, !menu.classList.contains('hidden'));
  };
  document.addEventListener('click', (e) => { if (!menu.contains(e.target)) hideMenu(); });
}

/** The login form (or signup) in a dialog over whatever is on screen. Resolves true once logged in. */
export function openAuthDialog(account, kind = 'login') {
  return new Promise((resolve) => {
    const box = el('div', { class: 'auth-dialog panel' });
    const scrim = el('div', { class: 'auth-scrim', onclick: (e) => { if (e.target === scrim) close(false); } }, box);
    const onKey = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(false); } };
    const close = (ok) => { scrim.remove(); window.removeEventListener('keydown', onKey, true); resolve(ok); };
    const show = (k) => box.replaceChildren(authForm(k, account, { done: () => close(true), switchTo: show, cancel: () => close(false) }));
    window.addEventListener('keydown', onKey, true);
    show(kind);
    document.body.append(scrim);
  });
}
