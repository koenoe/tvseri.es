import { pluralNoun } from '@tvseri.es/utils';
import { formatCappedCount } from '@/lib/formatCount';

/**
 * `plural` for a TMDB count, which stops at its cap: `20,000+ series`
 * (`formatCappedCount`).
 */
export const pluralCapped = (count: number, one: string, many?: string) =>
  `${formatCappedCount(count)} ${pluralNoun(count, one, many)}`;

/** "All 10 out" in the middle of a line: "all 10 out" */
export const lowerFirst = (text: string): string =>
  text.charAt(0).toLowerCase() + text.slice(1);
