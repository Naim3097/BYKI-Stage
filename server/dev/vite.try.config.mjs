// Development only: a second dev server on port 5190 for trying the store with commerce
// variables set, without touching the usual dev server on 5180 or its cache.
// Start it from the repository folder (docs/revamp/05b-backend-notes.md, "Try the manual
// flow locally"):
//
//   node --env-file=<a file outside this folder> node_modules/vite/bin/vite.js --config server/dev/vite.try.config.mjs
import { fileURLToPath } from 'node:url';
import base from '../../vite.config.js';

const root = fileURLToPath(new URL('../../', import.meta.url));

export default {
  ...base,
  root,
  cacheDir: fileURLToPath(new URL('../../node_modules/.vite-try/', import.meta.url)),
  clearScreen: false,
  server: { ...base.server, port: 5190, strictPort: true },
};
