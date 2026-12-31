// Development only (07 §11.3): HTML requests are rendered through src/entry-server.jsx, the way the
// prerender renders them, and then hydrated. Hydration warnings therefore show in the browser console
// while pages are built. DEV_SSR=off turns it off (the client then renders the page by itself).
// The order of the head follows 07 §4.3: headToHtml() fills <!--app-head-->, Vite's entry follows in the
// template, and headEndToHtml() (JSON-LD) goes last, just before </head>.
// CSS arrives with the JavaScript in development, so the first paint before scripts run is unstyled.
import fs from 'node:fs';
import path from 'node:path';
import { buildEnv, loadSite } from './env.mjs';

const SKIP = /^\/(?:@|src\/|node_modules\/|__|api(?:\/|$)|admin(?:\/|$))/;

export function ssrInDev({ entry = '/src/entry-server.jsx', template = 'index.html' } = {}) {
  return {
    name: 'byki-ssr-dev',
    apply: 'serve',
    configureServer(server) {
      if (String(process.env.DEV_SSR ?? '').trim() === 'off') return;
      const root = server.config.root;
      // Added directly, so it runs before Vite's own HTML fallback (and after the /api middleware,
      // which commerceApi() registers first).
      server.middlewares.use(async (req, res, next) => {
        if (req.method !== 'GET' && req.method !== 'HEAD') return next();
        if (!String(req.headers.accept ?? '').includes('text/html')) return next();
        // Prefixing the origin keeps "//evil.example" a path: new URL(path, base) would read it as a host.
        const raw = req.originalUrl ?? req.url ?? '/';
        const url = new URL(raw.startsWith('/') ? `http://localhost${raw}` : raw, 'http://localhost');
        const p = url.pathname;
        if (SKIP.test(p) || /\.[a-z0-9]+$/i.test(p)) return next();
        try {
          // Vercel answers a trailing slash with 308 (trailingSlash: false). Do the same here.
          if (p.length > 1 && p.endsWith('/')) {
            res.statusCode = 308;
            res.setHeader('Location', p.replace(/\/+$/, '') + url.search);
            return res.end();
          }
          let html = fs.readFileSync(path.join(root, template), 'utf8');
          // A template without the markers is not an SSR template (the old single-page app): let Vite serve it.
          if (!html.includes('<!--app-html-->')) return next();
          const env = buildEnv({ site: await loadSite(root) });
          env.organizationLogo = fs.existsSync(path.join(root, 'public', 'brand', 'byki-logo-512.png'));
          const mod = await server.ssrLoadModule(entry);
          const result = await mod.render(p, env);
          html = await server.transformIndexHtml(url.pathname + url.search, html);
          // Function replacements: a "$" in the page must never be read as a replacement pattern.
          const headHtml = mod.headToHtml(result.head);
          const endHtml = typeof mod.headEndToHtml === 'function' ? mod.headEndToHtml(result.head) : '';
          html = html
            .replace('<html lang="en">', () => `<html lang="${result.head.lang}">`)
            .replace('<!--app-head-->', () => headHtml)
            .replace('</head>', () => (endHtml ? `${endHtml}\n</head>` : '</head>'))
            .replace('<!--app-html-->', () => result.html);
          res.statusCode = result.status;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(req.method === 'HEAD' ? undefined : html);
        } catch (err) {
          server.ssrFixStacktrace(err);
          next(err);
        }
      });
    },
  };
}
