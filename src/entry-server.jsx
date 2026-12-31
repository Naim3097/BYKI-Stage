// The render contract (07 §4.2). The prerender (tools/prerender.mjs) and the dev SSR
// (tools/vite/ssr-dev.mjs) import this module; the browser never does.
//
//   render(url, env)  -> { html, status, head }   one page; url is a path without query or fragment
//   render404(env)    -> { html, status, head }   both languages' Lost content, for 404.html
//   headToHtml(head)      the <!--app-head--> marker's content (07 §4.3 items 1 to 9)
//   headEndToHtml(head)   JSON-LD, just before </head> (item 11)
//   readWords(id, lang)   words already loaded by render() (the prerender reads meta.updated for the sitemap)
//   device                src/data/media.js's device picture (the go-live gate of ruling C15)
//   deployment, commerceHint, siteEnv   the values this bundle was built with, so the prerender can
//                         refuse an environment that differs from the build's
//
// env: { origin, deployment, commerce, organizationLogo } from tools/vite/env.mjs buildEnv(), plus
// organizationLogo (true when public/brand/byki-logo-512.png exists).
// The server render never sees the query string, so pages render their neutral state and change it
// after hydration (07 §4.8).
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { Router } from './router/index.jsx';
import { normalizePath } from './router/path.js';
import App from './App.jsx';
import { match, preload, notFound, routeById } from './routes.js';
import { loadWords, readWords } from './content/index.js';
import { HeadCollector } from './components/Picture.jsx';
import { LostDocument } from './components/Lost.jsx';
import { buildHead, headToHtml, headEndToHtml } from './seo/head.js';
import fontLatinUrl from './assets/fonts/plus-jakarta-sans-latin-wght-normal.woff2?url';

export { routes, notFound, allPages, knownPaths, pathsOf, isPublished } from './routes.js';
export { readWords } from './content/index.js';
export { device } from './data/media.js';
export { deployment, commerceHint, siteEnv } from './lib/env.js';
export { headToHtml, headEndToHtml };

/** The latin Plus Jakarta Sans file's built URL (hashed), for the font preload (07 §4.2, §8). */
export const fontLatin = fontLatinUrl;

// Inter, for the demo phone only (07 §8.3; ruling C6). The demo builder adds the subset under
// src/assets/fonts/ or src/demo/; until a file exists the glob is empty and /demo preloads only the latin
// file. Routes list it with fonts: ['inter'].
const interFiles = import.meta.glob(['./assets/fonts/[Ii]nter*.woff2', './demo/**/[Ii]nter*.woff2'], {
  query: '?url', import: 'default', eager: true,
});
const fontInter = Object.keys(interFiles).sort().map((k) => interFiles[k])[0];

const withFonts = (env) => ({
  ...env,
  fonts: { latin: fontLatinUrl, ...(fontInter ? { inter: fontInter } : {}), ...(env?.fonts ?? {}) },
});

export async function render(url, env = {}) {
  // The browser router reads normalizePath(location.pathname); the server must agree, so
  // "//evil.example" renders the 404 (as "/evil.example") on both sides, never Home.
  const pathname = normalizePath(String(url ?? '/').split(/[?#]/)[0]);
  await preload(pathname);
  const m = match(pathname);
  const collector = { preloads: [], priority: 0 };
  const html = renderToString(
    <StrictMode>
      <HeadCollector collector={collector}>
        <Router url={pathname}>
          <App />
        </Router>
      </HeadCollector>
    </StrictMode>,
  );
  const head = buildHead({
    route: m.route,
    lang: m.lang,
    path: m.path,
    words: readWords(m.route.words[0], m.lang),
    siteWords: readWords('site', m.lang),
    env: withFonts(env),
    preloads: collector.preloads,
    routeById,
  });
  return { html, status: m.route === notFound ? 404 : 200, head };
}

/**
 * 404.html: both languages in LostDocument's frame (a skip link per language, the logo-only header, the
 * content and the footer's company line; request design-system-000), and no app script (the prerender adds
 * /recover.js only).
 */
export async function render404(env = {}) {
  await Promise.all(['en', 'ms'].flatMap((l) => [loadWords('lost', l), loadWords('site', l)]));
  const words = { en: readWords('lost', 'en'), ms: readWords('lost', 'ms') };
  const html = renderToString(
    <StrictMode>
      <LostDocument words={words} site={{ en: readWords('site', 'en'), ms: readWords('site', 'ms') }} />
    </StrictMode>,
  );
  const head = buildHead({
    route: notFound,
    lang: 'en',
    path: '/404',
    words: words.en,
    siteWords: readWords('site', 'en'),
    env: withFonts(env),
    routeById,
  });
  return { html, status: 404, head };
}
