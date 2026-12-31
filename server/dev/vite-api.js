// Development only: lets `npm run dev` answer /api with the same handlers Vercel runs
// (api/index.js -> server/router.js). Registered by vite.config.js for `vite serve` only;
// it is not part of the build and never runs on Vercel.
//
// With no commerce variables in the shell, every answer fails closed: /api/store says
// {"state":"closed"} and POST /api/orders answers 409 closed. To try the manual flow, see
// docs/revamp/05b-backend-notes.md (a second dev server on port 5190 with variables set).

import { Readable } from 'node:stream';

function isApi(url) {
  return url === '/api' || url.startsWith('/api/') || url.startsWith('/api?');
}

/** Node request to a web Request. x-forwarded-for is set from the socket, as Vercel does. */
function toRequest(req) {
  const url = new URL(req.originalUrl ?? req.url, `http://${req.headers.host ?? 'localhost'}`);
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined || key.startsWith(':')) continue;
    if (Array.isArray(value)) for (const v of value) headers.append(key, v);
    else headers.set(key, value);
  }
  headers.set('x-forwarded-for', req.socket?.remoteAddress ?? '127.0.0.1');
  const method = req.method ?? 'GET';
  const init = { method, headers };
  if (method !== 'GET' && method !== 'HEAD') {
    init.body = Readable.toWeb(req);
    init.duplex = 'half';
  }
  return new Request(url, init);
}

export function commerceApi() {
  return {
    name: 'byki-commerce-api',
    apply: 'serve',
    configureServer(server) {
      // Added directly (not in a returned function), so it runs before Vite's SPA fallback.
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !isApi(req.url)) return next();
        try {
          const mod = await server.ssrLoadModule('/api/index.js');
          const response = await mod.default.fetch(toRequest(req));
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (err) {
          next(err);
        }
      });
    },
  };
}
