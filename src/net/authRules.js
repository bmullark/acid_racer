/**
 * What a name and password must be. The server checks the same rules (server/accounts.js imports these),
 * the signup form checks them first so a mistake is shown before anything is sent.
 */
export const AUTH_RULES = { minName: 3, minPassword: 8, maxPassword: 200 };

/** The letters a name may keep (the server strips the rest). */
const nameLetters = (name) => String(name ?? '').replace(/[^\p{L}\p{N} _.'&!-]/gu, '').trim();

/** A signup form's problem as a short message, or '' if it can be sent. */
export function signupProblem({ name, password, confirm }) {
  if (nameLetters(name).length < AUTH_RULES.minName) return `NAMES NEED AT LEAST ${AUTH_RULES.minName} LETTERS OR NUMBERS`;
  if (String(password ?? '').length < AUTH_RULES.minPassword) return `PASSWORDS NEED AT LEAST ${AUTH_RULES.minPassword} CHARACTERS`;
  if (password.length > AUTH_RULES.maxPassword) return 'THAT PASSWORD IS TOO LONG';
  if (password !== confirm) return 'THE PASSWORDS DO NOT MATCH';
  return '';
}

/** A login form's problem, or '' (the server says whether the pair is right). */
export function loginProblem({ name, password }) {
  if (!nameLetters(name)) return 'ENTER YOUR NAME';
  if (!password) return 'ENTER YOUR PASSWORD';
  return '';
}
