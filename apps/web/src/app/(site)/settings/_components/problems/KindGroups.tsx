'use client';

import type { SeriesCandidate } from '@tvseri.es/schemas';
import { AnimatePresence } from 'motion/react';
import type { ReactNode } from 'react';
import LeavingItem from '@/components/motion/LeavingItem';
import type { ProblemItem } from '@/lib/import/problems';
import {
  ITEM_COUNT,
  PROBLEM_GROUP_WORDS,
  type ProblemUnit,
} from '@/lib/import/problemWords';
import AmbiguousItem from './AmbiguousItem';
import type { Fix } from './fix';
import NotFoundItem, { type NotFoundHandlers } from './NotFoundItem';
import ProblemGroup from './ProblemGroup';

type GroupProps = Readonly<{
  /** Beside the group's header (a sync's Skip all) */
  action?: ReactNode;
  /** An item a page added after the first render (Show more): it opens into the list */
  arrives?: (item: ProblemItem) => boolean;
  bodyId: string;
  /** What follows the items (the import's summed-up rest) */
  children?: ReactNode;
  count: number;
  /** Fixes kept per item (the import) */
  fixes?: Readonly<Record<string, Fix>>;
  items: ReadonlyArray<ProblemItem>;
  onToggle: () => void;
  /** Its items have all just been skipped (a sync's Skip all): they leave in turn */
  sweeping?: boolean;
  /** The swept items have left */
  onSwept?: () => void;
  open: boolean;
  unit: ProblemUnit;
}>;

/** "Which series?", shared by the import and the sync's review list */
export function AmbiguousProblems({
  action,
  arrives,
  bodyId,
  children,
  count,
  fixes,
  items,
  onPick,
  onSkip,
  onSwept,
  onToggle,
  onUndo,
  open,
  sweeping = false,
  unit,
}: GroupProps &
  Readonly<{
    onPick: (item: ProblemItem, candidate: SeriesCandidate) => void;
    onSkip: (item: ProblemItem) => void;
    onUndo?: (key: string) => void;
  }>) {
  return (
    <ProblemGroup
      action={action}
      bodyId={bodyId}
      count={count}
      name={PROBLEM_GROUP_WORDS.ambiguous.name}
      onToggle={onToggle}
      open={open}
      what={PROBLEM_GROUP_WORDS.ambiguous.what[unit]}
    >
      <AnimatePresence
        custom={sweeping}
        initial={false}
        onExitComplete={onSwept}
      >
        {items.map((item, index) => {
          const itemCount = ITEM_COUNT[unit](item.indexes.length);
          return (
            <LeavingItem
              arrive={arrives?.(item) ?? false}
              index={index}
              key={item.key}
            >
              <AmbiguousItem
                count={itemCount}
                fix={fixes?.[item.key]}
                item={item}
                onPick={onPick}
                onSkip={onSkip}
                onUndo={onUndo}
              />
            </LeavingItem>
          );
        })}
      </AnimatePresence>
      {children}
    </ProblemGroup>
  );
}

export function NotFoundProblems({
  action,
  arrives,
  bodyId,
  children,
  count,
  fixes,
  handlers,
  items,
  onSwept,
  onToggle,
  open,
  sweeping = false,
  unit,
}: GroupProps & Readonly<{ handlers: NotFoundHandlers }>) {
  return (
    <ProblemGroup
      action={action}
      bodyId={bodyId}
      count={count}
      name={PROBLEM_GROUP_WORDS.notFound.name}
      onToggle={onToggle}
      open={open}
      what={PROBLEM_GROUP_WORDS.notFound.what}
    >
      <AnimatePresence
        custom={sweeping}
        initial={false}
        onExitComplete={onSwept}
      >
        {items.map((item, index) => {
          const itemCount = ITEM_COUNT[unit](item.indexes.length);
          return (
            <LeavingItem
              arrive={arrives?.(item) ?? false}
              index={index}
              key={item.key}
            >
              <NotFoundItem
                count={itemCount}
                fix={fixes?.[item.key]}
                handlers={handlers}
                item={item}
              />
            </LeavingItem>
          );
        })}
      </AnimatePresence>
      {children}
    </ProblemGroup>
  );
}
