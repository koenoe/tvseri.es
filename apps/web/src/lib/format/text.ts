import { pluralNoun } from '@tvseri.es/utils';
import { formatCappedCount } from '@/lib/formatCount';

/**
 * `plural` for a TMDB count, which stops at its cap: `20,000+ series`
 * (`formatCappedCount`).
 */
export const pluralCapped = (count: number, one: string, many?: string) =>
  `${formatCappedCount(count)} ${pluralNoun(count, one, many)}`;
