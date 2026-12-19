/**
 * Password hashing and session tokens with Web Crypto only (PBKDF2-SHA-256), so the same code runs under
 * Node and on Cloudflare Workers, like the rest of the API. See docs/decisions/035-accounts.md.
 */
const ITERATIONS = 210_000;           // OWASP's 2023 figure for PBKDF2-SHA-256
const SALT_BYTES = 16;
const HASH_BITS = 256;
const TOKEN_BYTES = 32;

const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (str) => Uint8Array.from(str.match(/../g) || [], (h) => parseInt(h, 16));
const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));

async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, HASH_BITS));
}

/** The stored form of a password: `pbkdf2$<iterations>$<salt hex>$<hash hex>`. */
export async function hashPassword(password, iterations = ITERATIONS) {
  const salt = randomHex(SALT_BYTES);
  return `pbkdf2$${iterations}$${salt}$${await derive(password, fromHex(salt), iterations)}`;
}

/** Does `password` match a stored hash? Compares in constant time. */
export async function verifyPassword(password, stored) {
  const [scheme, iterations, salt, expected] = String(stored).split('$');
  if (scheme !== 'pbkdf2' || !expected) return false;
  const actual = await derive(password, fromHex(salt), Number(iterations));
  let diff = actual.length ^ expected.length;
  for (let i = 0; i < Math.min(actual.length, expected.length); i++) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

/** A random session token (64 hex characters). */
export const newToken = () => randomHex(TOKEN_BYTES);
