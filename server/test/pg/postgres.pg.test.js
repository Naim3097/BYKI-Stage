// The store contract and the concurrency checks on real Postgres (05 §10.1, §14.1).
// Skipped unless TEST_DATABASE_URL points at a throwaway database: never production,
// because every test empties the tables. One file, so one process uses the database
// at a time, even when a wider glob such as "server/**/*.test.js" picks it up.
//
//   TEST_DATABASE_URL=... npm run test:pg
//
// The concurrency half is also the check that the Neon driver's WebSocket transactions
// work from this code (05 §7.2, ASSUMED until it passes).
import { storeContract } from '../helpers/store-contract.js';
import { concurrencyContract } from '../helpers/concurrency-contract.js';
import { freshPostgresStore, testDatabaseUrl } from '../helpers/pg.js';

const skip = testDatabaseUrl ? false : 'TEST_DATABASE_URL is not set';

storeContract('postgres', freshPostgresStore, { skip });
concurrencyContract('postgres', freshPostgresStore, { skip });
