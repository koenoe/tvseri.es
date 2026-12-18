'use client';

import type { UnresolvedGroup } from '@tvseri.es/schemas';
import { AnimatePresence } from 'motion/react';
import { type RefObject, useMemo, useState } from 'react';
import { changeBlock } from '@/components/connections/pass/changeBlock';
import Button from '@/components/ui/button/Button';
import {
  type LooksWatchedItem,
  looksWatchedItems,
  type ReviewItem,
  reviewProblems,
} from '@/lib/connections/review/serviceReview';
import { overflowLine, REVIEW_WORDS } from '@/lib/connections/review/words';
import { problemGroups } from '@/lib/import/problems';
import { PROBLEM_GROUP_WORDS } from '@/lib/import/problemWords';
import { reviewHandlers } from '../_lib/serviceReviewHandlers';
import ReviewGroup from './ReviewGroup';
import { LooksWatchedLine, NotFoundLine, WhichSeriesLine } from './ReviewLines';
import useReviewFocus from './useReviewFocus';
import type useServiceReview from './useServiceReview';

/** Lines at first, and with each Show more */
const STEP = 10;

const AMBIGUOUS = {
  name: PROBLEM_GROUP_WORDS.ambiguous.name,
  what: PROBLEM_GROUP_WORDS.ambiguous.what.entries,
};

/**
 * To review's entries, one line each, by kind, ten at a time. A chunk of its
 * own (`reviewListLoader`): nobody sees it before two presses.
 */
export default function ReviewList({
  heading,
  onShown,
  overflow,
  review,
  section,
  shown = STEP,
}: Readonly<{
  heading: RefObject<HTMLElement | null>;
  /** How many lines are out; To review's, so shutting it keeps them */
  onShown: (shown: number) => void;
  overflow: number;
  review: ReturnType<typeof useServiceReview>;
  section: RefObject<HTMLElement | null>;
  shown: number | undefined;
}>) {
  const { closed, entries, remaining } = review;
  const [picked, setPicked] = useState<string | null>(null);
  const [sweeping, setSweeping] = useState<UnresolvedGroup | null>(null);
  const groups = useMemo(
    () => problemGroups(reviewProblems(entries, closed)),
    [closed, entries],
  );
  const looksWatched = useMemo(
    () => looksWatchedItems(entries, closed),
    [closed, entries],
  );
  const order: ReadonlyArray<ReviewItem> = [
    ...looksWatched,
    ...groups.ambiguous,
    ...groups.notFound,
  ];
  const { goTo, leave, leaveAfter } = useReviewFocus({
    heading,
    order,
    overflow,
    remaining,
    section,
  });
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
  // Ten at a time, whatever their kind
  const limit = new Set(order.slice(0, shown).map(({ key }) => key));
  const drawn = <Item extends ReviewItem>(items: ReadonlyArray<Item>) =>
    items.filter(({ key }) => limit.has(key));
  const hidden = order.length - limit.size;
  const toggleLine = (key: string) =>
    changeBlock(section.current, () =>
      setPicked((was) => (was === key ? null : key)),
    );
  const showMore = () => {
    if (hidden === 0) {
      review.more();
      onShown(shown + STEP);
      return;
    }
    const next = order[shown]?.key;
    changeBlock(section.current, () => onShown(shown + STEP));
    // The button stands under ten more lines now: on to the first of them
    goTo(next);
  };
  const swept = () => setSweeping(null);
  const skippedAll = (
    group: UnresolvedGroup,
    items: ReadonlyArray<ReviewItem>,
    closedCount: number,
  ) => {
    setSweeping(group);
    leaveAfter(closedCount);
    review.sweep(items);
  };
  const shows = (group: UnresolvedGroup, items: ReadonlyArray<ReviewItem>) =>
    items.length > 0 || sweeping === group;
  const handlers = reviewHandlers({ fix, skip });
  const which = drawn(groups.ambiguous);
  const none = drawn(groups.notFound);
  const seen = drawn(looksWatched);
  // What every kind is given alike
  const shared = {
    arrives: review.arrives,
    onSkippedAll: skippedAll,
    onSwept: swept,
    sweeping,
  };
  const pickProps = { handlers, onToggle: toggleLine, picked };
  const moreLabel =
    hidden > 0
      ? REVIEW_WORDS.showNext.replace('{n}', `${Math.min(STEP, hidden)}`)
      : REVIEW_WORDS.showMore;
  return (
    <div className="-mt-3 pb-6">
      {overflow > 0 ? (
        <p className="pt-3 text-meta text-white/80">{overflowLine(overflow)}</p>
      ) : null}
      <AnimatePresence initial={false}>
        {shows('looks-watched', seen) ? (
          <ReviewGroup
            {...shared}
            all={looksWatched}
            group="looks-watched"
            items={seen}
            key="looks-watched"
            words={REVIEW_WORDS.looksWatched}
          >
            {(item) => (
              <LooksWatchedLine
                item={item}
                onMark={markWatched}
                onSkip={skip}
              />
            )}
          </ReviewGroup>
        ) : null}
        {shows('ambiguous', which) ? (
          <ReviewGroup
            {...shared}
            all={groups.ambiguous}
            group="ambiguous"
            items={which}
            key="ambiguous"
            words={AMBIGUOUS}
          >
            {(item) => <WhichSeriesLine {...pickProps} item={item} />}
          </ReviewGroup>
        ) : null}
        {shows('not-found', none) ? (
          <ReviewGroup
            {...shared}
            all={groups.notFound}
            group="not-found"
            items={none}
            key="not-found"
            words={PROBLEM_GROUP_WORDS.notFound}
          >
            {(item) => <NotFoundLine {...pickProps} item={item} />}
          </ReviewGroup>
        ) : null}
      </AnimatePresence>
      {hidden > 0 || (remaining > 0 && review.hasMore) ? (
        <Button
          className="mt-3 w-full justify-center border-0 bg-white/10 font-semibold"
          onClick={showMore}
          pending={review.loading}
          size="lg"
          variant="tonal"
        >
          {moreLabel}
        </Button>
      ) : null}
    </div>
  );
}
