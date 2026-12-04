/**
 * The one-off move of caught-up series that still run from Finished to Up
 * to date (`migratePlacement`), and its reverse. A dry run by default: it
 * prints each member's counts, and one member's series in detail. Every
 * write is conditional, so a second run writes nothing and a mark made
 * meanwhile wins. Needs the stage's resources and AWS credentials:
 *
 *   npx sst shell --stage <stage> -- npx tsx apps/api/scripts/migrate-placement.ts --detail <username> --out <file.json>
 *   npx sst shell --stage <stage> -- npx tsx apps/api/scripts/migrate-placement.ts --write --out <file.json>
 *   npx sst shell --stage <stage> -- npx tsx apps/api/scripts/migrate-placement.ts --reverse --write
 *
 * `--user <username>` runs that member alone (and prints them in detail);
 * `--detail <username>` prints that member in detail in a run of everyone;
 * `--out <file>` saves the plan as JSON.
 */
import { writeFile } from 'node:fs/promises';
import { migratePlacement } from '../src/lib/db/list/migratePlacement';
import { findUser } from '../src/lib/db/user';

/** A flag's value; a flag without one stops the run, so `--user` alone never widens it to everyone */
const flag = (name: string) => {
  const index = process.argv.indexOf(name);
  if (index === -1) return undefined;
  const value = process.argv[index + 1];
  if (!value || value.startsWith('--')) {
    throw new Error(`${name} needs a value`);
  }
  return value;
};

const userIdOf = async (username: string | undefined) => {
  if (!username) return undefined;
  const user = await findUser({ username });
  if (!user) {
    throw new Error(`No member named ${username}`);
  }
  return user.id;
};

const write = process.argv.includes('--write');
const reverse = process.argv.includes('--reverse');
const out = flag('--out');
const only = await userIdOf(flag('--user'));
const detail = only ?? (await userIdOf(flag('--detail')));

const report = await migratePlacement({
  reverse,
  write,
  ...(only && { userId: only }),
});

for (const member of report.plan.members) {
  const counts = Object.entries(member.counts)
    .map(([decision, count]) => `${decision} ${count}`)
    .join(', ');
  console.info(`${member.userId}: ${member.total} (${counts})`);
}
for (const row of report.plan.rows.filter((row) => row.userId === detail)) {
  const date = row.createdAt
    ? new Date(row.createdAt).toISOString()
    : 'no date';
  console.info(
    `  ${row.seriesId} ${row.title} · ${row.status ?? 'no facts'} · next ${row.nextAirDate ?? 'none'} · ${date} → ${row.decision}`,
  );
}
if (out) {
  await writeFile(out, JSON.stringify(report.plan, null, 2));
  console.info(`Plan saved to ${out}`);
}
const direction = reverse ? 'Up to date → Finished' : 'Finished → Up to date';
console.info(
  write
    ? `${direction}: ${report.written} written`
    : `${direction}: dry run, nothing written (--write to write)`,
);
