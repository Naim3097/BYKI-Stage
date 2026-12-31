// Picks the store (05-commerce-architecture.md §10.1):
// - STORE_STORAGE=postgres (the default) needs DATABASE_URL;
// - STORE_STORAGE=file is for local development only, and refuses anywhere else.
// Creating a store connects to nothing; the first query does.

import { StoreUnavailable } from '../lib/errors.js';
import { createFileStore } from './file.js';
import { createPostgresStore } from './postgres.js';
import { createNeonDb } from './neon.js';

/** @returns {import('./types.js').Store} */
export function createStore(env) {
  if (env.storage.kind === 'file') {
    // Anywhere but local development the file store refuses; the store then reads as closed.
    if (!env.localOnly) throw new StoreUnavailable(new Error('file_store_is_local_only'));
    return createFileStore({ env });
  }
  if (!env.storage.databaseUrl) throw new StoreUnavailable();
  return createPostgresStore({ db: createNeonDb(env.storage.databaseUrl) });
}
