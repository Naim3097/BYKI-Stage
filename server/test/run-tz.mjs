// Runs the whole server test suite three times, with the process time zone set to UTC,
// Asia/Kuala_Lumpur and America/Los_Angeles. Prices, expiry, email dates and the CSV
// must not depend on the machine's time zone (05 §5.4, §14.1).
//
//   npm run test:tz

import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ZONES = ['UTC', 'Asia/Kuala_Lumpur', 'America/Los_Angeles'];

let failed = 0;
for (const tz of ZONES) {
  console.log(`\n=== TZ=${tz} ===`);
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=dot', 'server/test/*.test.js'], {
    cwd: ROOT,
    env: { ...process.env, TZ: tz },
    stdio: 'inherit',
  });
  if (r.status !== 0) {
    failed += 1;
    console.error(`Tests failed with TZ=${tz}`);
  }
}
if (failed) process.exit(1);
console.log(`\nAll tests passed in ${ZONES.length} time zones.`);
