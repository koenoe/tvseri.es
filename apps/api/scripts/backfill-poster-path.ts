/**
 * The one-off backfill of `posterPath` (`backfillPosterPath`) for items that
 * store only the deprecated `posterImage` URL. A dry run by default: it
 * prints each item's keys and the path it would get. `--write` writes them,
 * each only while it still has no path, so a second run writes nothing.
 * Needs the stage's resources and AWS credentials, and runs on Node's own
 * type stripping (nothing to download):
 *
 *   npx sst shell --stage production -- node apps/api/scripts/backfill-poster-path.ts
 *   npx sst shell --stage production -- node apps/api/scripts/backfill-poster-path.ts --write
 */
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

// The API's source imports `@/…` and extensionless paths, as its bundler
// reads them; Node's ESM loader needs the file, so resolve them here (as
// the e2e stub API does) before the source loads
const src = fileURLToPath(new URL('../src/', import.meta.url));
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      const path = specifier.startsWith('@/')
        ? `${src}${specifier.slice(2)}`
        : specifier.startsWith('.') && context.parentURL
          ? fileURLToPath(new URL(specifier, context.parentURL))
          : null;
      const file =
        path &&
        [`${path}.ts`, `${path}/index.ts`].find((candidate) =>
          existsSync(candidate),
        );
      if (!file) {
        throw error;
      }
      return nextResolve(pathToFileURL(file).href, context);
    }
  },
});

const { backfillPosterPath } = await import('../src/lib/db/backfillPosterPath');

if (process.argv.includes('--help')) {
  console.info('node apps/api/scripts/backfill-poster-path.ts [--write]');
  process.exit(0);
}

const write = process.argv.includes('--write');
const report = await backfillPosterPath({ write });

for (const row of report.rows) {
  console.info(
    row.posterPath
      ? `${row.table} ${row.pk} ${row.sk} → ${row.posterPath}`
      : `${row.table} ${row.pk} ${row.sk} → no path (stored: ${JSON.stringify(row.posterImage)})`,
  );
}
const derived = report.rows.filter((row) => row.posterPath).length;
const counts = ['Watched', 'Lists']
  .map(
    (table) =>
      `${table} ${report.rows.filter((row) => row.table === table).length}`,
  )
  .join(', ');
console.info(
  `${report.rows.length} items (${counts}), ${derived} with a path, ${report.rows.length - derived} without`,
);
console.info(
  write
    ? `${report.written} written`
    : 'dry run, nothing written (--write to write)',
);
