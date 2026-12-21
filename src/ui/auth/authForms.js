import { el } from '../../util/dom.js';
import { signupProblem, loginProblem } from '../../net/authRules.js';
import { getPlayerName, setPlayerName } from '../menu/playerName.js';
import { toast } from '../toast.js';

/**
 * The LOG IN and SIGN UP forms. The menu shows them as screens, the builder in a dialog
 * (ui/auth/authDialog.js); both pass the same three callbacks:
 *   done()        signed in
 *   switchTo(k)   'login' | 'signup': show the other form
 *   cancel()      BACK
 */
export function authForm(kind, account, callbacks) {
  return kind === 'signup' ? signupForm(account, callbacks) : loginForm(account, callbacks);
}

const input = (attrs) => el('input', { class: 'menu-input', spellcheck: 'false', ...attrs });
const nameInput = () => input({ maxlength: '24', placeholder: 'NAME', autocomplete: 'username', value: getPlayerName() });

/** Wire a form: check it locally, call the account, show the server's answer in the error line. */
function form({ account, title, blurb, fields, submitLabel, check, send, alt }, { done, switchTo, cancel }) {
  const error = el('p', { class: 'blurb error', role: 'alert' });
  const submit = el('button', { class: 'menu-btn go big', type: 'submit' }, submitLabel);
  const node = el('form', { class: 'auth-form', novalidate: '' },
    el('h2', {}, title),
    el('p', { class: 'blurb' }, blurb),
    el('div', { class: 'menu-list' }, ...Object.values(fields), error, submit,
      el('button', { class: 'auth-switch', type: 'button', onclick: () => switchTo(alt.kind) }, alt.label),
      el('button', { class: 'menu-btn', type: 'button', onclick: cancel }, '◀ BACK')));
  node.addEventListener('submit', async (e) => {
    e.preventDefault();
    const values = Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, f.value]));
    error.textContent = check(values);
    if (error.textContent) return;
    submit.disabled = true;
    try {
      await send(values);
      if (!getPlayerName()) setPlayerName(account.user.name);
      toast(`LOGGED IN AS ${account.user.name.toUpperCase()}`);
      done();
    } catch (err) {
      error.textContent = err.status ? err.message.toUpperCase() : 'COULD NOT REACH THE RACE SERVER';
      submit.disabled = false;
    }
  });
  queueMicrotask(() => (fields.name.value ? fields.password : fields.name).focus());
  return node;
}

function loginForm(account, callbacks) {
  return form({
    account,
    title: 'LOG IN',
    blurb: 'Log in to save and share the tracks you build. Racing needs no account.',
    fields: { name: nameInput(), password: input({ type: 'password', maxlength: '200', placeholder: 'PASSWORD', autocomplete: 'current-password' }) },
    submitLabel: 'LOG IN ▶',
    check: loginProblem,
    send: ({ name, password }) => account.signIn(name, password),
    alt: { kind: 'signup', label: 'NEW HERE? SIGN UP' },
  }, callbacks);
}

function signupForm(account, callbacks) {
  return form({
    account,
    title: 'SIGN UP',
    blurb: 'Pick a racing name and a password (8 characters or more). The name is yours from then on.',
    fields: {
      name: nameInput(),
      password: input({ type: 'password', maxlength: '200', placeholder: 'PASSWORD', autocomplete: 'new-password' }),
      confirm: input({ type: 'password', maxlength: '200', placeholder: 'PASSWORD AGAIN', autocomplete: 'new-password' }),
    },
    submitLabel: 'CREATE ACCOUNT ▶',
    check: signupProblem,
    send: ({ name, password }) => account.signUp(name, password),
    alt: { kind: 'login', label: 'HAVE AN ACCOUNT? LOG IN' },
  }, callbacks);
}
