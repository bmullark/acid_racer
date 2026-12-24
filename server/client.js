/**
 * Who is calling, from a Node request. Behind nginx the socket is nginx itself, and the last X-Forwarded-For
 * entry is the one it added (earlier ones are the caller's word).
 */
export const clientOf = (req) => ({
  ip: req.headers['x-forwarded-for']?.split(',').pop().trim() || req.socket.remoteAddress,
  userAgent: req.headers['user-agent'] || '',
});

const LOOPBACK = /^(127\.|::1$)/;

/**
 * The key an address is limited under, or null when it isn't known. Loopback counts as unknown: it is either
 * development, or an nginx that isn't passing addresses on, and limiting that would limit every player as one.
 * One IPv6 customer holds a whole /64, so those share a key.
 */
export function addressKey(ip) {
  const address = String(ip ?? '').toLowerCase().replace(/^::ffff:(?=\d+\.)/, '');
  if (!address || LOOPBACK.test(address)) return null;
  if (!address.includes(':')) return address;
  const [head, tail] = address.split('::');
  const groups = head ? head.split(':') : [];
  if (tail !== undefined) {
    const last = tail ? tail.split(':') : [];
    while (groups.length + last.length < 8) groups.push('0');
    groups.push(...last);
  }
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':');
}
