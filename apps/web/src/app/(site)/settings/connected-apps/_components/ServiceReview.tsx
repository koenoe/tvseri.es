'use client';

import type { ConnectionUnresolvedPage } from '@tvseri.es/schemas';
import { formatGrouped, pluralNoun } from '@tvseri.es/utils';
import { useId, useMemo, useRef } from 'react';
import { appToggleId } from '@/components/connections/AppsAccordion';
import {
  OPTION_LINE_CLASS,
  OPTION_TITLE_CLASS,
} from '@/components/connections/layout';
import { usePublishReviewCount } from '@/components/connections/reviewCount';
import { useConnectedService } from '@/components/connections/ServiceContext';
import RollingCount from '@/components/motion/RollingCount';
import Button from '@/components/ui/button/Button';
import {
  focusTargetAfter,
  type LooksWatchedItem,
  looksWatchedItems,
  type ReviewItem,
  reviewProblems,
} from '@/lib/connections/review/serviceReview';
import { problemGroups } from '@/lib/import/problems';
import { SMALL_BUTTON } from '../../_components/problems/styles';
import ServiceReviewGroups from './ServiceReviewGroups';
import useServiceReview from './useServiceReview';

const overflowLine = (overflow: number) =>
  `${formatGrouped(overflow)} more ${overflow === 1 ? 'wasn’t' : 'weren’t'} kept: the list was full`;

const controlOf = (section: HTMLElement, key: string) =>
  Array.from(section.querySelectorAll<HTMLElement>('[data-problem-key]'))
    .find((frame) => frame.dataset.problemKey === key)
    ?.querySelector<HTMLElement>('button') ?? null;

/**
 * `count` is the server's total, including entries not loaded yet. When an item
 * leaves, focus moves to the next one, else the heading, else the card's
 * toggle; after a Skip all, to the heading or the toggle.
 */
export default function ServiceReview({
  count,
  overflow,
  page,
}: Readonly<{
  count: number;
  overflow: number;
  page: ConnectionUnresolvedPage;
}>) {
  const service = useConnectedService();
  const headingId = useId();
  const section = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const review = useServiceReview(page, count);
  const { closed, entries, remaining } = review;
  const groups = useMemo(
    () => problemGroups(reviewProblems(entries, closed)),
    [closed, entries],
  );
  const looksWatched = useMemo(
    () => looksWatchedItems(entries, closed),
    [closed, entries],
  );
  // The sync row above says "N to review" from this, as it changes
  usePublishReviewCount(service.id, remaining + overflow);
  if (remaining === 0 && overflow === 0) {
    return null;
  }

  // Before the item leaves, while its neighbours are still drawn
  const leave = (item: ReviewItem) => {
    const order = [
      ...groups.ambiguous,
      ...groups.notFound,
      ...looksWatched,
    ].map(({ key }) => key);
    const target = focusTargetAfter(order, item.key);
    const next =
      target && section.current ? controlOf(section.current, target) : null;
    if (next) {
      next.focus();
    } else {
      leaveAfter(item.indexes.length);
    }
  };
  const leaveAfter = (closed: number) => {
    if (remaining > closed || overflow > 0) {
      heading.current?.focus();
    } else {
      document.getElementById(appToggleId(service.id))?.focus();
    }
  };
  const fix: typeof review.fix = (item, pick, label) => {
    leave(item);
    review.fix(item, pick, label);
  };
  const skip = (item: ReviewItem) => {
    leave(item);
    review.skip(item);
  };
  const markWatched = (item: LooksWatchedItem) =>
    fix(item, item.pick, item.label);
  const skippedAll = (
    closedCount: number,
    items: ReadonlyArray<ReviewItem>,
  ) => {
    leaveAfter(closedCount);
    review.sweep(items);
  };

  const noun = pluralNoun(remaining, 'entry', 'entries');
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3"
      ref={section}
    >
      <div className="flex flex-col gap-1">
        <h3
          className={OPTION_TITLE_CLASS}
          id={headingId}
          ref={heading}
          tabIndex={-1}
        >
          To review
        </h3>
        {remaining > 0 ? (
          <p className={OPTION_LINE_CLASS}>
            <RollingCount value={remaining} /> {noun} the sync couldn’t settle ·
            fix them here, or skip
          </p>
        ) : null}
        {overflow > 0 ? (
          <p className={OPTION_LINE_CLASS}>{overflowLine(overflow)}</p>
        ) : null}
      </div>
      <ServiceReviewGroups
        arrives={review.arrives}
        fix={fix}
        groups={groups}
        looksWatched={looksWatched}
        markWatched={markWatched}
        onSkippedAll={skippedAll}
        skip={skip}
      />
      {remaining > 0 && review.hasMore ? (
        <div>
          <Button
            className={SMALL_BUTTON}
            onClick={review.more}
            pending={review.loading}
            size="xs"
            variant="tonal"
          >
            <span className="text-body-sm">Show more</span>
          </Button>
        </div>
      ) : null}
    </section>
  );
}
