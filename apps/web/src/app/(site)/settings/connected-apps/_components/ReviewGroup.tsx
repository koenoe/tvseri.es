'use client';

import type { UnresolvedGroup } from '@tvseri.es/schemas';
import { AnimatePresence } from 'motion/react';
import type { ReactNode } from 'react';

import FoldPresence from '@/components/motion/FoldPresence';
import LeavingItem from '@/components/motion/LeavingItem';
import type { ReviewItem } from '@/lib/connections/review/serviceReview';
import SkipAllButton from './SkipAllButton';

/**
 * A kind of entry in the review list: what it is and what to do about it,
 * Skip all for more than one, then its lines. Skip all closes the ones not
 * shown yet too; the lines leave one after another, then the kind folds.
 */
export default function ReviewGroup<Item extends ReviewItem>({
  all,
  arrives,
  children,
  group,
  items,
  onSkippedAll,
  onSwept,
  sweeping,
  words: { name, what },
}: Readonly<{
  /** Its entries, shown or not */
  all: ReadonlyArray<Item>;
  /** A line Show more brought: it opens into the list */
  arrives: (item: ReviewItem) => boolean;
  children: (item: Item) => ReactNode;
  group: UnresolvedGroup;
  /** The ones shown */
  items: ReadonlyArray<Item>;
  onSkippedAll: (
    group: UnresolvedGroup,
    items: ReadonlyArray<ReviewItem>,
    closed: number,
  ) => void;
  onSwept: () => void;
  /** The kind Skip all is closing */
  sweeping: UnresolvedGroup | null;
  words: Readonly<{ name: string; what: string }>;
}>) {
  const swept = sweeping === group;
  const skipped = (closed: number) => onSkippedAll(group, all, closed);
  return (
    <FoldPresence>
      <div className="pt-4 [:not(:first-child)>&]:pt-7">
        <div className="mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3">
          <div>
            <h4 className="text-body-sm/5 font-semibold">{name}</h4>
            <p className="text-[13px]/4.5 text-pretty text-white/80">{what}</p>
          </div>
          {all.length > 1 ? (
            <div className="has-data-asking:col-span-full has-data-asking:mt-2">
              <SkipAllButton
                group={group}
                groupName={name}
                onSkipped={skipped}
              />
            </div>
          ) : null}
        </div>
        <AnimatePresence
          custom={swept}
          initial={false}
          onExitComplete={onSwept}
        >
          {items.map((item, index) => {
            const arrive = arrives(item);
            return (
              <LeavingItem arrive={arrive} index={index} key={item.key}>
                {children(item)}
              </LeavingItem>
            );
          })}
        </AnimatePresence>
      </div>
    </FoldPresence>
  );
}
