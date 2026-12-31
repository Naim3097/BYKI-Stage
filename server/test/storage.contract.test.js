// The store contract on the file store. The same contract runs on Postgres in
// server/test/pg/storage.pg.test.js when TEST_DATABASE_URL is set (npm run test:pg).
import path from 'node:path';
import { createFileStore } from '../storage/file.js';
import { storeContract } from './helpers/store-contract.js';
import { testEnv, tempDir } from './helpers/setup.js';

storeContract('file', async () => {
  const tmp = tempDir();
  return { store: createFileStore({ env: testEnv(), filePath: path.join(tmp.dir, 'store.json') }), cleanup: tmp.cleanup };
});
