// Production build step: push the Prisma schema to the database.
//
// If the database host cannot be reached (paused, over its plan quota, network),
// the build continues with a warning so the site can still be deployed. Any other
// failure, such as a schema the database refuses, still fails the build.
import { spawnSync } from 'node:child_process';

const run = spawnSync('npx', ['prisma', 'db', 'push', '--skip-generate'], { encoding: 'utf8', env: process.env });
const out = `${run.stdout ?? ''}${run.stderr ?? ''}`;
process.stdout.write(out);

if (run.status === 0) process.exit(0);

const unreachable = /P1001|P1002|P1017|Can't reach database server|exceeded the quota|ECONNREFUSED|ETIMEDOUT|ENOTFOUND/i.test(out);
if (unreachable) {
  console.warn('\n[db-push] WARNING: the database could not be reached, so the schema was NOT pushed. Continuing with the build.');
  console.warn('[db-push] Check the database plan or quota, then redeploy if the schema changed.');
  process.exit(0);
}
process.exit(run.status ?? 1);
