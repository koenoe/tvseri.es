import cn from '@/lib/cn';

import Badge from './Badge';

/**
 * The episode code badge's box per place.
 */
const CODE_BADGE_SIZE = {
  /** Stats' First and last cards: the code's 24px, 54 wide */
  card: 'min-w-[54px]',
  /** Home's In progress rows (20 × 50, 7px in) */
  home: 'h-5 min-w-12.5',
  /** The profile's Coming up tickets, the season ledger, Settings' Plex card and its list of marks: 20 × 50 */
  lane: 'h-5 min-w-[50px] shrink-0',
  /** A 22px meta line: Out now, Paused, history, a visitor's rows */
  meta: 'h-[22px] min-w-[54px]',
  /**
   * A poster caption's meta line (Library tiles, a landing's grid): smaller
   * than every other code, 20px in 11px semibold, as wide as its code, so
   * the facts beside it keep their room under a narrow poster
   */
  tile: 'h-5 min-w-0 px-[5px] text-[11px] font-semibold',
} as const;

export type CodeBadgeSize = keyof typeof CODE_BADGE_SIZE;

/**
 * An episode or season code (`S04E02`) in a row's meta line, at its place's
 * size. Without `code` it is the badge's empty box (a placeholder passes
 * `FLAT` as `className`).
 *
 * @example
 * <CodeBadge code="S04E02" size="meta" />
 * <CodeBadge className={FLAT} size="lane" />
 */
export default function CodeBadge({
  className,
  code,
  size,
}: Readonly<{ className?: string; code?: string; size: CodeBadgeSize }>) {
  const classes = cn(CODE_BADGE_SIZE[size], className);
  return (
    <Badge className={classes} variant="code">
      {code}
    </Badge>
  );
}
