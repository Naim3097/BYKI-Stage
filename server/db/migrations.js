// Applies the SQL files in server/db/migrations/ in order, each in its own transaction,
// recorded in schema_migrations (05-commerce-architecture.md §10.4).

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const MIGRATIONS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');

/**
 * @param {{ query: Function, transaction: Function }} db  an adapter with tx.exec for scripts
 * @returns {Promise<string[]>} the versions applied by this call
 */
export async function migrate(db, { dir = MIGRATIONS_DIR } = {}) {
  await db.query('create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null default now())');
  const done = new Set((await db.query('select version from schema_migrations')).rows.map((r) => r.version));
  const files = readdirSync(dir).filter((f) => /^\d{3}_[a-z0-9_]+\.sql$/.test(f)).sort();
  const applied = [];
  for (const file of files) {
    const version = file.slice(0, 3);
    if (done.has(version)) continue;
    const script = readFileSync(path.join(dir, file), 'utf8');
    await db.transaction(async (tx) => {
      await tx.exec(script);
      await tx.query('insert into schema_migrations (version) values ($1)', [version]);
    });
    applied.push(version);
  }
  return applied;
}
