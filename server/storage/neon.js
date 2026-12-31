// The database adapter for Neon (05-commerce-architecture.md §10.2, §7.2).
//
// - Single statements go over HTTP: neon(url, { fullResults: true }) and sql.query(text, params).
//   (Since driver 1.0, neon() is a tagged-template function; parameterised strings use .query.)
// - Transactions that branch on locked rows use a Pool over WebSocket, created and ended
//   inside the call, as Neon's serverless guidance requires. Node 22 and newer has a global
//   WebSocket, which the driver uses when no constructor is configured.
// ASSUMED (05 §7.2): this works unchanged on Vercel Node 24 in sin1. The concurrency test on
// the first Preview checks it.
// Nothing connects until the first query.

import { neon, Pool } from '@neondatabase/serverless';
import { reveal } from '../lib/secret.js';

/**
 * @param {import('../lib/secret.js').Secret|string} databaseUrl
 * @returns {{ query: Function, exec: Function, transaction: Function }}
 */
export function createNeonDb(databaseUrl) {
  const url = reveal(databaseUrl);
  let sql = null;
  const http = () => {
    sql ??= neon(url, { fullResults: true });
    return sql;
  };

  return {
    async query(text, params = []) {
      const r = await http().query(text, params);
      return { rows: r.rows, rowCount: r.rowCount };
    },

    /** Runs a multi-statement script (migrations) in one transaction on a WebSocket client. */
    async exec(script) {
      return this.transaction((tx) => tx.exec(script));
    },

    async transaction(fn) {
      const pool = new Pool({ connectionString: url, max: 1 });
      pool.on('error', () => {});
      const client = await pool.connect();
      try {
        await client.query('begin');
        const tx = {
          async query(text, params = []) {
            const r = await client.query(text, params);
            return { rows: r.rows, rowCount: r.rowCount };
          },
          async exec(script) {
            await client.query(script);
          },
        };
        const result = await fn(tx);
        await client.query('commit');
        return result;
      } catch (err) {
        try {
          await client.query('rollback');
        } catch {
          // the connection is going away anyway
        }
        throw err;
      } finally {
        client.release();
        await pool.end().catch(() => {});
      }
    },
  };
}
