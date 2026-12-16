import { createLimiter } from '@tvseri.es/utils';
import { Resource } from 'sst';
import { scanPages } from '@/lib/db/scan';
import { refreshWatchingNow } from '@/lib/watchingNow';

/** Members worked out at once: each reads its own partition and shared facts */
const CONCURRENCY = 4;

/**
 * The one-off backfill of what each member is watching now
 * (`refreshWatchingNow`), so the follow lists and Circle read it stored from
 * the first view after the deploy rather than each working it out once.
 * Nothing depends on it: a member without one is worked out live and stored
 * by the first view, so it may run any time after the deploy, or never.
 * Idempotent; a dry run works the answers out and stores nothing. Members
 * whose account is being deleted are left alone. Run by the owner:
 * scripts/backfillWatchingNow.ts.
 */
export const backfillWatchingNow = async ({
  write,
}: Readonly<{ write: boolean }>) => {
  const report = {
    /** Stored and holding already */
    held: 0,
    /** Worked out without some series' facts (TMDB): left to the first view */
    incomplete: 0,
    members: 0,
    watching: 0,
    written: write,
  };
  const limit = createLimiter(CONCURRENCY);
  for await (const rows of scanPages(Resource.Users.name)) {
    const ids = rows.flatMap((row) =>
      typeof row.id === 'string' && !row.deletionRequestedAt ? [row.id] : [],
    );
    const results = await Promise.all(
      ids.map((id) =>
        limit(() => refreshWatchingNow(id, Date.now(), { write })),
      ),
    );
    for (const result of results) {
      report.members++;
      report.held += result.held ? 1 : 0;
      report.incomplete += result.complete ? 0 : 1;
      report.watching += result.watching ? 1 : 0;
    }
  }
  return report;
};
