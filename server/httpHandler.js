import { SESSION_HEADER } from './accounts.js';
import { clientOf } from './client.js';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': `content-type,${SESSION_HEADER}`, 'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS' };
const METHODS = CORS['access-control-allow-methods'].split(',').concat('HEAD');
const MAX_BODY_BYTES = 64 * 1024;                                 // the biggest thing anyone sends is a share code

/** The request's body, or null when it is too big. Throws if the caller hangs up halfway. */
async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/**
 * Put the web-standard API (server/api.js) behind node:http. Nothing a caller sends may escape as a rejected
 * promise: Node ends the whole process for one of those, and every live race with it.
 */
export function createHttpHandler(api) {
  const reply = (res, status, headers = {}) => res.writeHead(status, { ...CORS, ...headers }).end();

  async function answer(req, res) {
    if (!METHODS.includes(req.method)) return reply(res, 405);
    if (req.method === 'OPTIONS') return reply(res, 204);
    const url = `http://localhost${req.url}`;
    if (!req.url.startsWith('/') || !URL.canParse(url)) return reply(res, 400);
    const body = await readBody(req);
    if (!body) return reply(res, 413, { connection: 'close' });
    const headers = req.headers[SESSION_HEADER] ? { [SESSION_HEADER]: req.headers[SESSION_HEADER] } : {};
    const hasBody = body.length && !['GET', 'HEAD'].includes(req.method);
    const response = await api(new Request(url, { method: req.method, headers, body: hasBody ? body : undefined }), clientOf(req));
    res.writeHead(response.status, { ...Object.fromEntries(response.headers), ...CORS });
    res.end(Buffer.from(await response.arrayBuffer()));
  }

  return (req, res) => answer(req, res).catch((e) => {
    if (res.destroyed || req.destroyed) return;                   // they hung up: nobody to tell
    console.error(e);
    if (res.headersSent) res.end(); else reply(res, 500);
  });
}
