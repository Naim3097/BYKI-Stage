// A Postgres store on the throwaway database in TEST_DATABASE_URL, for the contract and
// concurrency tests. Never point TEST_DATABASE_URL at production: every test empties the
// tables.

import { readEnv } from '../../config/env.js';
import { createPostgresStore } from '../../storage/postgres.js';
import { createNeonDb } from '../../storage/neon.js';
import { migrate } from '../../db/migrations.js';

export const testDatabaseUrl = readEnv().storage.testDatabaseUrl;

/** Empties every table and puts back the rows the migration seeds. */
export async function resetDatabase(db) {
  await db.query(`truncate orders, order_items, payments, payment_events, inventory, counters, pioneer_numbers, outbox,
    order_events, store_settings, store_events, rate_limits, cron_runs restart identity cascade`);
  await db.query("insert into counters (name) values ('pioneer'), ('live_check') on conflict do nothing");
  await db.query('insert into store_settings default values on conflict do nothing');
  await db.query("insert into inventory (sku) values ('byki-obd') on conflict do nothing");
}

let migrated = null;

/** A fresh, empty Postgres store (migrates once per process). */
export async function freshPostgresStore() {
  const db = createNeonDb(testDatabaseUrl);
  migrated ??= migrate(db);
  await migrated;
  await resetDatabase(db);
  return { store: createPostgresStore({ db }) };
}
