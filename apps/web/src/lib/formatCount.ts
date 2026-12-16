import { isCappedCount, TMDB_COUNT_CAP } from '@tvseri.es/constants';
import { formatGrouped } from '@tvseri.es/utils';

/**
 * The one way a TMDB series count is printed (hero facts, meta lines, tiles,
 * chips): grouped, and "20,000+" where TMDB's count stops at its cap.
 */
export const formatCappedCount = (value: number): string =>
  isCappedCount(value)
    ? `${formatGrouped(TMDB_COUNT_CAP - 1)}+`
    : formatGrouped(value);
