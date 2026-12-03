/**
 * The one-off migration of Hide into Stopped (`backfillStopped`). A dry run
 * by default: it prints each hide with the place it would get. `--write`
 * writes them, each only while it still says Hide, so a second run finds
 * nothing. Needs the stage's resources and AWS credentials:
 *
 *   npx sst shell --stage production -- npx tsx apps/api/scripts/backfill-stopped.ts
 *   npx sst shell --stage production -- npx tsx apps/api/scripts/backfill-stopped.ts --write
 */
import { backfillStopped } from '../src/lib/db/prefs/backfillStopped';

const write = process.argv.includes('--write');
const report = await backfillStopped({ write });
for (const row of report.rows) {
  const place = row.stoppedAt
    ? `${row.stoppedAt.code} · ${new Date(row.stoppedAt.at).toISOString()}`
    : 'no regular episode watched: renamed only';
  console.info(`${row.userId} ${row.seriesId}: ${place}`);
}
console.info(
  write
    ? `${report.written} of ${report.rows.length} hides written as stops`
    : `${report.rows.length} hides planned; dry run, nothing written (--write to write)`,
);
