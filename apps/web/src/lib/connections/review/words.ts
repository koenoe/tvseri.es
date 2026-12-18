import { formatGrouped, plural } from '@tvseri.es/utils';

/**
 * A sync's review list in words: the web's card and the native app's answer
 * say the same. The groups shared with the import are in
 * `@/lib/import/problemWords` (`PROBLEM_GROUP_WORDS`, `PROBLEM_ITEM_WORDS`).
 */

export const REVIEW_WORDS = {
  allDone: 'Nothing left to review',
  looksWatched: {
    name: 'Looks watched',
    what: 'Mark the ones you did finish',
  },
  markWatched: 'Mark watched',
  /** After the count: "3 entries the sync couldn’t settle · …" */
  settleTail: 'the sync couldn’t settle · fix them here, or skip',
  showMore: 'Show more',
  /** The rows held but not drawn yet */
  showNext: 'Show {n} more',
  title: 'To review',
} as const;

/** "12 more weren’t kept: the list was full" */
export const overflowLine = (overflow: number): string =>
  `${formatGrouped(overflow)} more ${overflow === 1 ? 'wasn’t' : 'weren’t'} kept: the list was full`;

/** A fix's toast: what it wrote, or that the pick fit none of them */
export const fixToast = (written: number, closed: number, label: string) =>
  closed > 0
    ? `Marked ${plural(written, 'episode')} of ${label}`
    : `No episode of ${label} fits. Pick one from the list.`;

/** "Skipped Top Boy" */
export const skippedToast = (title: string): string => `Skipped ${title}`;

/** "Skipped 12 entries" */
export const skippedAllToast = (closed: number): string =>
  `Skipped ${plural(closed, 'entry', 'entries')}`;

/** Skip all's question before it closes a group for good */
export const skipAllQuestion = (groupName: string): string =>
  `Skip every entry in ${groupName}, the ones not shown yet too? They won’t come back.`;

/** A suggestion's buttons name their episode: "Mark watched: Severance · S02E02" */
export const markWatchedLabel = (title: string): string =>
  `${REVIEW_WORDS.markWatched}: ${title}`;

export const skipLabel = (title: string): string => `Skip: ${title}`;
