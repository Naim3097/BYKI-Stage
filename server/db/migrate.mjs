// Applies database migrations. Run by the person deploying, with the connection string
// set for this one command only; deploys never run it (05-commerce-architecture.md §10.4).
//
//   DATABASE_URL=... node server/db/migrate.mjs           the database in DATABASE_URL
//   TEST_DATABASE_URL=... node server/db/migrate.mjs --test   the throwaway test database
//
// Safe order: migrate, then deploy, then open. The store stays closed until the schema
// version matches what the code expects.

import { readEnv } from '../config/env.js';
import { createNeonDb } from '../storage/neon.js';
import { migrate } from './migrations.js';

const env = readEnv();
const useTest = process.argv.includes('--test');
const url = useTest ? env.storage.testDatabaseUrl : env.storage.databaseUrl;
if (!url) {
  console.error(`${useTest ? 'TEST_DATABASE_URL' : 'DATABASE_URL'} is not set. Set it for this command only.`);
  process.exit(1);
}
try {
  const applied = await migrate(createNeonDb(url));
  console.log(applied.length ? `Applied migrations: ${applied.join(', ')}` : 'The database is up to date.');
} catch (err) {
  console.error(`Migration failed: ${err.code ?? ''} ${String(err.message ?? err).split('\n')[0]}`);
  process.exit(1);
}
