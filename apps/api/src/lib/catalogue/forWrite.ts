import type { TvSeries } from '@tvseri.es/schemas';

import { TMDB_CONCURRENCY } from '@/lib/upstream/budget';
import { createLimiter } from '@/utils/limit';
import { readShow } from './stored';

/** A write names a show TMDB doesn't know: nothing of it is stored */
export class UnknownSeriesError extends Error {
  override name = 'UnknownSeriesError';
}

/** One show as `showsForWrite` reads it; throws UnknownSeriesError */
export const showForWrite = async (id: number): Promise<TvSeries> => {
  const show = await readShow(id, 'mark');
  if (!show) {
    throw new UnknownSeriesError(`Unknown series: ${id}`);
  }
  return show;
};

/**
 * The shows a write stores rows of, by id: what they're called, their slug,
 * poster and status are TMDB's, never a client's (lists and History are read
 * on public profiles). One read of the mark copy per distinct id
 * (`readShow`: stored an hour, a show TMDB doesn't know too). Throws
 * UnknownSeriesError naming the ids TMDB doesn't know, before anything is
 * written.
 */
export const showsForWrite = async (
  ids: ReadonlyArray<number>,
): Promise<ReadonlyMap<number, TvSeries>> => {
  const distinct = [...new Set(ids)];
  const limit = createLimiter(TMDB_CONCURRENCY);
  const shows = await Promise.all(
    distinct.map((id) => limit(() => readShow(id, 'mark'))),
  );
  const known = new Map(
    distinct.flatMap((id, index) => {
      const show = shows[index];
      return show ? [[id, show] as const] : [];
    }),
  );
  const unknown = distinct.filter((id) => !known.has(id));
  if (unknown.length > 0) {
    throw new UnknownSeriesError(`Unknown series: ${unknown.join(', ')}`);
  }
  return known;
};
