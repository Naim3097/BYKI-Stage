// The payment service's addresses. The BYKI website calls the first three from the browser; Lean.x calls the last.
//   GET  /banks         the banks and e-wallets to pay with
//   POST /orders        places an order, gives the Lean.x page to pay on
//   GET  /orders/:ref   what became of an order
//   POST /callback      Lean.x saying a bill has changed
import { parseCallback } from './leanx.js';
import { REF } from './orders.js';

const MINUTE = 60 * 1000;

/** At most `max` calls for one key in each window. */
function limiter(max, windowMs, now) {
  const seen = new Map();
  return (key) => {
    const at = now();
    if (seen.size > 5000) for (const [k, v] of seen) if (v.until <= at) seen.delete(k);
    const entry = seen.get(key);
    if (!entry || entry.until <= at) {
      seen.set(key, { count: 1, until: at + windowMs });
      return true;
    }
    entry.count += 1;
    return entry.count <= max;
  };
}

function readBody(req, max) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > max) {
        reject(new Error('too large'));
        req.destroy();
      } else chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export function createApp({ orders, origins, now = Date.now, log = console }) {
  const placing = limiter(6, 10 * MINUTE, now);
  const reading = limiter(90, MINUTE, now);
  const calling = limiter(120, MINUTE, now);

  // Caddy sits in front and sets X-Forwarded-For to the caller's own address.
  const callerOf = (req) => String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() || req.socket.remoteAddress || '';

  return async function handle(req, res) {
    const origin = req.headers.origin;
    const allowed = origin && origins.includes(origin);
    const send = (status, body) => {
      const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin' };
      if (allowed) headers['Access-Control-Allow-Origin'] = origin;
      res.writeHead(status, headers);
      res.end(JSON.stringify(body));
    };

    try {
      const { pathname } = new URL(req.url, 'http://x');
      const caller = callerOf(req);

      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          Vary: 'Origin',
          ...(allowed ? {
            'Access-Control-Allow-Origin': origin,
            'Access-Control-Allow-Methods': 'GET, POST',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Max-Age': '86400',
          } : {}),
        });
        return res.end();
      }

      if (req.method === 'GET' && pathname === '/health') return send(200, { ok: true });

      if (req.method === 'GET' && pathname === '/banks') {
        if (!reading(caller)) return send(429, { error: 'too_many' });
        try {
          return send(200, { banks: await orders.banks() });
        } catch {
          return send(503, { error: 'payment_unavailable' });
        }
      }

      if (req.method === 'POST' && pathname === '/orders') {
        // Only the BYKI website may place an order: a form on another site cannot.
        if (!allowed) return send(403, { error: 'forbidden' });
        if (!placing(caller)) return send(429, { error: 'too_many' });
        let input;
        try {
          input = JSON.parse(await readBody(req, 16 * 1024));
        } catch {
          return send(400, { error: 'invalid_order', field: 'name' });
        }
        const placed = await orders.place(input);
        if (placed.ok) return send(200, { ref: placed.ref, payUrl: placed.payUrl });
        const status = placed.error === 'invalid_order' ? 400 : 503;
        return send(status, { error: placed.error, ...(placed.field ? { field: placed.field } : {}) });
      }

      if (req.method === 'GET' && pathname.startsWith('/orders/')) {
        if (!reading(caller)) return send(429, { error: 'too_many' });
        const ref = decodeURIComponent(pathname.slice('/orders/'.length));
        const order = REF.test(ref) ? await orders.status(ref) : null;
        return order ? send(200, order) : send(404, { error: 'not_found' });
      }

      if (req.method === 'POST' && pathname === '/callback') {
        // Always answered with 200, so Lean.x does not keep sending. What is in the body is not
        // believed: it names an order, and Lean.x is then asked about that order's bill.
        if (calling(caller)) {
          const body = await readBody(req, 64 * 1024).catch(() => '');
          const { ref } = parseCallback(body, String(req.headers['content-type'] ?? ''));
          if (ref && REF.test(ref)) await orders.called(ref).catch((err) => log.error('[app] callback failed', ref, err?.message));
          else log.info('[app] a callback named no order of ours');
        }
        return send(200, { ok: true });
      }

      return send(404, { error: 'not_found' });
    } catch (err) {
      log.error('[app]', req.method, req.url, err?.message);
      if (!res.headersSent) send(500, { error: 'failed' });
      else res.end();
    }
  };
}
