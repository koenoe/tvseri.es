'use client';

import { AnimatePresence } from 'motion/react';
import type { ReactNode } from 'react';

import LeavingItem from '@/components/motion/LeavingItem';
import type {
  LooksWatchedItem,
  ReviewItem,
} from '@/lib/connections/review/serviceReview';
import { REVIEW_WORDS } from '@/lib/connections/review/words';
import ProblemGroup from '../../_components/problems/ProblemGroup';
import LooksWatchedRow from './LooksWatchedRow';

/**
 * "Looks watched": episodes the service never saw finished though a later
 * one was started after them. The review list's own group and rows, so it
 * folds, counts and sweeps as "Which series?" and "Not found" do.
 */
export default function LooksWatchedGroup({
  action,
  arrives,
  bodyId,
  items,
  onMark,
  onSkip,
  onSwept,
  onToggle,
  open,
  sweeping,
}: Readonly<{
  /** Beside the group's header: Skip all */
  action: ReactNode;
  arrives: (item: ReviewItem) => boolean;
  bodyId: string;
  items: ReadonlyArray<LooksWatchedItem>;
  onMark: (item: LooksWatchedItem) => void;
  onSkip: (item: LooksWatchedItem) => void;
  onSwept: () => void;
  onToggle: () => void;
  open: boolean;
  /** Its items have all just been skipped: they leave in turn */
  sweeping: boolean;
}>) {
  return (
    <ProblemGroup
      action={action}
      bodyId={bodyId}
      count={items.length}
      name={REVIEW_WORDS.looksWatched.name}
      onToggle={onToggle}
      open={open}
      what={REVIEW_WORDS.looksWatched.what}
    >
      <AnimatePresence
        custom={sweeping}
        initial={false}
        onExitComplete={onSwept}
      >
        {items.map((item, index) => (
          <LeavingItem arrive={arrives(item)} index={index} key={item.key}>
            <LooksWatchedRow item={item} onMark={onMark} onSkip={onSkip} />
          </LeavingItem>
        ))}
      </AnimatePresence>
    </ProblemGroup>
  );
}
