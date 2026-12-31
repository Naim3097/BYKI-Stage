// The site's Vite config (07 §4, §11.3). It stays a plain object: server/dev/vite.try.config.mjs
// spreads it for the commerce trial server on port 5190.
//
// - Ports: 5180 is the shared dev server (`npm run dev`), 5181 is `vite preview` for QA.
// - /api in development runs the same handlers as Vercel (server/dev/vite-api.js, from the back end).
// - HTML in development is rendered through src/entry-server.jsx, then hydrated (tools/vite/ssr-dev.mjs).
// - Words modules get their {fact:} tokens filled at build time (tools/vite/content.mjs).
// - Legal Markdown compiles to { html, headings } (tools/vite/legal.mjs).
// - `vite preview` behaves like Vercel's static hosting (tools/vite/preview.mjs).
// - Builds write to BUILD_DIR when it is set (scratch folders for parallel builders), else dist/;
//   the SSR build goes to the same folder plus "-server" (tools/vite/env.mjs).
// Saving this file, or anything in tools/vite/, restarts the dev server: see 07 §2.4 before editing.
import react from '@vitejs/plugin-react';
import { commerceApi } from './server/dev/vite-api.js';
import { bykiEnv } from './tools/vite/env.mjs';
import { content } from './tools/vite/content.mjs';
import { legal } from './tools/vite/legal.mjs';
import { ssrInDev } from './tools/vite/ssr-dev.mjs';
import { vercelLike } from './tools/vite/preview.mjs';

const browsers = ['chrome109', 'edge109', 'firefox115', 'safari16'];

// One entry chunk (request home-004): the app shell and the four components nearly every page uses, for the
// client build only. Without it Rollup cuts the shared code into small chunks, and every page pays for each
// chunk in its first load (07 §14). The SSR build is left alone.
const ENTRY_CHUNK = /\/src\/(main\.jsx|components\/(Text|Rows|Sections|Picture)\.jsx|site\.config\.js)$/;
const entryChunk = {
  name: 'byki-entry-chunk',
  apply: 'build',
  config(_, { isSsrBuild }) {
    if (isSsrBuild) return undefined;
    const manualChunks = (id) => (ENTRY_CHUNK.test(id.replace(/\\/g, '/')) ? 'index' : undefined);
    return { build: { rollupOptions: { output: { manualChunks } } } };
  },
};

export default {
  plugins: [bykiEnv(), content(), legal(), react(), commerceApi(), ssrInDev(), vercelLike(), entryChunk],
  // Only variables starting with BYKI_PUBLIC_ reach the browser. Server settings never do.
  envPrefix: 'BYKI_PUBLIC_',
  // Scan only the site for dependencies, not the HTML prototypes under docs/.
  optimizeDeps: { entries: ['index.html'] },
  server: { port: 5180, strictPort: true },
  preview: { port: 5181, strictPort: true },
  build: {
    target: browsers,
    cssTarget: browsers,
    cssMinify: true,
    assetsInlineLimit: 0,
  },
};
