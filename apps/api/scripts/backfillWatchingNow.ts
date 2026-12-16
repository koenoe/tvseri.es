/**
 * One-off: stores what every member is watching now
 * (lib/repair/watchingNow.ts), so the follow lists and Circle read it stored
 * from the start. A dry run unless `--write`; safe to run again, and safe to
 * skip: a member without one is worked out by the first view that needs it.
 *
 * Run from the repo root, inside `sst shell` for the stage (it links the
 * tables, the cache and the TMDB key; tsx resolves the `@/` paths):
 *
 *   pnpm sst shell --stage production -- \
 *     pnpm dlx tsx --tsconfig apps/api/tsconfig.json \
 *     apps/api/scripts/backfillWatchingNow.ts [--write] [--yes]
 */
import { stdin as input, stdout as output } from 'node:process';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { Resource } from 'sst';

import { backfillWatchingNow } from '../src/lib/repair/watchingNow.ts';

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
    `Store what every member is watching on stage "${stage}"? Type the stage name to go on: `,
  );
  prompt.close();
  if (answer.trim() !== stage) {
    console.log('Nothing written.');
    process.exit(1);
  }
}

console.log(`${values.write ? 'Backfilling' : 'Dry run on'} stage "${stage}"…`);
const report = await backfillWatchingNow({ write: values.write });
console.log(
  [
    `Members: ${report.members}`,
    `  watching something: ${report.watching}`,
    `  stored and holding already: ${report.held}`,
    `  missing some facts (left to the first view): ${report.incomplete}`,
    report.written ? 'Written.' : 'Dry run: nothing written (add --write).',
  ].join('\n'),
);
