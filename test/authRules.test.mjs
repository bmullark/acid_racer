import test from 'node:test';
import assert from 'node:assert/strict';
import { signupProblem, loginProblem, AUTH_RULES } from '../src/net/authRules.js';
import { ACCOUNT_LIMITS } from '../server/accounts.js';

const good = { name: 'Racer', password: 'longenough', confirm: 'longenough' };

test('a good signup has no problem', () => {
  assert.equal(signupProblem(good), '');
});

test('signup catches short names, short passwords and a mistyped confirmation', () => {
  assert.match(signupProblem({ ...good, name: 'ab' }), /NAMES/);
  assert.match(signupProblem({ ...good, name: '##!' }), /NAMES/);   // only one letter survives cleaning
  assert.match(signupProblem({ ...good, password: 'short', confirm: 'short' }), /PASSWORDS/);
  assert.match(signupProblem({ ...good, confirm: 'longenougH' }), /MATCH/);
});

test('login only needs something in each box', () => {
  assert.equal(loginProblem({ name: 'Racer', password: 'x' }), '');
  assert.match(loginProblem({ name: ' ', password: 'x' }), /NAME/);
  assert.match(loginProblem({ name: 'Racer', password: '' }), /PASSWORD/);
});

test('the server checks the same limits as the form', () => {
  for (const k of Object.keys(AUTH_RULES)) assert.equal(ACCOUNT_LIMITS[k], AUTH_RULES[k]);
});
