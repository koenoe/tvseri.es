/**
 * One-off: rows stored before the API took a show's title, slug and poster
 * (an episode's title, still and air date, and a streaming service's name
 * and logo) from TMDB get TMDB's
 * (lib/repair/displayData.ts). A dry run unless `--write`; safe to run again.
 *
 * Run from the repo root, inside `sst shell` for the stage (it links the
 * tables, the cache and the TMDB key; tsx resolves the `@/` paths):
 *
 *   pnpm sst shell --stage production -- \
 *     pnpm dlx tsx --tsconfig apps/api/tsconfig.json \
 *     apps/api/scripts/repairDisplayData.ts [--write] [--yes]
 *
 * Only what rows show changes: the watched stream passes over these writes
 * (no show placed again, no list item moved, no counter). It reads every
 * show in the tables through the stored mark copy, so the first run asks TMDB
 * about shows nobody marked this month, at the API's own pace. Read the dry
 * run's counts per field first: rows whose names TMDB changed since are
 * fixed too.
 */
import { stdin as input, stdout as output } from 'node:process';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { Resource } from 'sst';

import { repairDisplayData } from '../src/lib/repair/displayData.ts';

const { values } = parseArgs({
  options: {
    write: { default: false, type: 'boolean' },
    yes: { default: false, type: 'boolean' },
  },
});

const stage = Resource.App.stage;

if (values.write && !values.yes) {
  const prompt = createInterface({ input, output });
  const answer = await prompt.question(
    `Write the repair to stage "${stage}"? Type the stage name to go on: `,
  );
  prompt.close();
  if (answer.trim() !== stage) {
    console.log('Nothing written.');
    process.exit(1);
  }
}

console.log(`${values.write ? 'Repairing' : 'Dry run on'} stage "${stage}"…`);
const report = await repairDisplayData({ write: values.write });
console.log(
  [
    `List items and parked copies to fix: ${report.listItems}`,
    `Watched rows to fix: ${report.watchedItems}`,
    `  of which lose their episode's text (TMDB no longer lists it): ${report.blanked}`,
    `Members' services lists to fix: ${report.services}`,
    `Members: ${report.users}, shows: ${report.series}`,
    `Rows per field: ${JSON.stringify(report.fields)}`,
    `Shows TMDB doesn't know (left alone): ${report.unknownSeries.join(', ') || 'none'}`,
    `Services TMDB doesn't list (left alone): ${report.unknownProviders.join(', ') || 'none'}`,
    ...report.examples.map((example) => `  ${example}`),
    report.written ? 'Written.' : 'Dry run: nothing written (add --write).',
  ].join('\n'),
);
