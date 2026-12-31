// The one Vercel function for /api (05-commerce-architecture.md §9.1, C15). vercel.json
// rewrites /api/:path* here; server/router.js does the rest. Keep this file thin.
import { handle } from '../server/router.js';

export default {
  fetch(request) {
    return handle(request);
  },
};
