'use client';

import type { UnresolvedGroup } from '@tvseri.es/schemas';
import { AnimatePresence } from 'motion/react';
import { useState } from 'react';
import { useConnectedService } from '@/components/connections/ServiceContext';
import FoldPresence from '@/components/motion/FoldPresence';
import type {
  LooksWatchedItem,
  ReviewItem,
} from '@/lib/connections/review/serviceReview';
import { REVIEW_WORDS } from '@/lib/connections/review/words';
import type { ProblemGroups } from '@/lib/import/problems';
import { PROBLEM_GROUP_WORDS } from '@/lib/import/problemWords';
import {
  AmbiguousProblems,
  NotFoundProblems,
} from '../../_components/problems/KindGroups';
import { rowsIn } from '../../_components/problems/problemRows';
import {
  type ReviewFixes,
  reviewHandlers,
} from '../_lib/serviceReviewHandlers';
import LooksWatchedGroup from './LooksWatchedGroup';
import SkipAllButton from './SkipAllButton';

/**
 * A group folds away with the list's 12px gap above it: it draws the gap
 * itself (`pt-3`) and takes the list's back (`-mt-3`).
 */
const GROUP_FOLD = '-mt-3';
const GROUP_GAP = 'pt-3';

type Group = 'ambiguous' | 'looksWatched' | 'notFound';

/** The group as Skip all names it to the API */
const UNRESOLVED_GROUP: Readonly<Record<Group, UnresolvedGroup>> = {
  ambiguous: 'ambiguous',
  looksWatched: 'looks-watched',
  notFound: 'not-found',
};

/** The groups' names, as Skip all says them (their headers' words) */
const AMBIGUOUS = PROBLEM_GROUP_WORDS.ambiguous.name;
const NOT_FOUND = PROBLEM_GROUP_WORDS.notFound.name;
const LOOKS_WATCHED = REVIEW_WORDS.looksWatched.name;

/**
 * Skip closes the entry for good; each group's Skip all closes all of its
 * entries, the ones not loaded yet too: the group stays while its items leave
 * one after another, then folds away.
 */
export default function ServiceReviewGroups({
  arrives,
  fix,
  groups,
  looksWatched,
  markWatched,
  onSkippedAll,
  skip,
}: Readonly<
  ReviewFixes & {
    /** An item Show more brought: it opens into its group */
    arrives: (item: ReviewItem) => boolean;
    groups: ProblemGroups;
    looksWatched: ReadonlyArray<LooksWatchedItem>;
    markWatched: (item: LooksWatchedItem) => void;
    /** After a Skip all: how many it closed, and the group's loaded items */
    onSkippedAll: (closed: number, items: ReadonlyArray<ReviewItem>) => void;
  }
>) {
  const { id } = useConnectedService();
  const ambiguousId = `${id}-review-ambiguous`;
  const notFoundId = `${id}-review-not-found`;
  const looksWatchedId = `${id}-review-looks-watched`;
  const [open, setOpen] = useState<Readonly<Record<Group, boolean>>>({
    ambiguous: true,
    looksWatched: true,
    notFound: true,
  });
  const [sweeping, setSweeping] = useState<Group | null>(null);
  const swept = () => setSweeping(null);
  const toggle = (group: Group) => () =>
    setOpen((was) => ({ ...was, [group]: !was[group] }));
  /**
   * Skip all for a group of more than one (a group of one has its own
   * Skip). A shut group has no items drawn to leave: it goes at once.
   */
  const skipAllOf = (
    group: Group,
    items: ReadonlyArray<ReviewItem>,
    name: string,
  ) => {
    if (items.length < 2) {
      return null;
    }
    const skipped = (closed: number) => {
      setSweeping(open[group] ? group : null);
      onSkippedAll(closed, items);
    };
    return (
      <SkipAllButton
        group={UNRESOLVED_GROUP[group]}
        groupName={name}
        onSkipped={skipped}
      />
    );
  };
  const shows = (group: Group, items: ReadonlyArray<ReviewItem>) =>
    items.length > 0 || sweeping === group;
  const { notFound, pickCandidate } = reviewHandlers({ fix, skip });
  const ambiguousCount = rowsIn(groups.ambiguous);
  const notFoundCount = rowsIn(groups.notFound);
  const skipAmbiguous = skipAllOf('ambiguous', groups.ambiguous, AMBIGUOUS);
  const skipNotFound = skipAllOf('notFound', groups.notFound, NOT_FOUND);
  const skipLooksWatched = skipAllOf(
    'looksWatched',
    looksWatched,
    LOOKS_WATCHED,
  );
  const toggleAmbiguous = toggle('ambiguous');
  const toggleNotFound = toggle('notFound');
  const toggleLooksWatched = toggle('looksWatched');
  const showAmbiguous = shows('ambiguous', groups.ambiguous);
  const showNotFound = shows('notFound', groups.notFound);
  const showLooksWatched = shows('looksWatched', looksWatched);
  return (
    <AnimatePresence initial={false}>
      {showAmbiguous ? (
        <FoldPresence className={GROUP_FOLD} key="ambiguous">
          <div className={GROUP_GAP}>
            <AmbiguousProblems
              action={skipAmbiguous}
              arrives={arrives}
              bodyId={ambiguousId}
              count={ambiguousCount}
              items={groups.ambiguous}
              onPick={pickCandidate}
              onSkip={skip}
              onSwept={swept}
              onToggle={toggleAmbiguous}
              open={open.ambiguous}
              sweeping={sweeping === 'ambiguous'}
              unit="entries"
            />
          </div>
        </FoldPresence>
      ) : null}
      {showNotFound ? (
        <FoldPresence className={GROUP_FOLD} key="not-found">
          <div className={GROUP_GAP}>
            <NotFoundProblems
              action={skipNotFound}
              arrives={arrives}
              bodyId={notFoundId}
              count={notFoundCount}
              handlers={notFound}
              items={groups.notFound}
              onSwept={swept}
              onToggle={toggleNotFound}
              open={open.notFound}
              sweeping={sweeping === 'notFound'}
              unit="entries"
            />
          </div>
        </FoldPresence>
      ) : null}
      {showLooksWatched ? (
        <FoldPresence className={GROUP_FOLD} key="looks-watched">
          <div className={GROUP_GAP}>
            <LooksWatchedGroup
              action={skipLooksWatched}
              arrives={arrives}
              bodyId={looksWatchedId}
              items={looksWatched}
              onMark={markWatched}
              onSkip={skip}
              onSwept={swept}
              onToggle={toggleLooksWatched}
              open={open.looksWatched}
              sweeping={sweeping === 'looksWatched'}
            />
          </div>
        </FoldPresence>
      ) : null}
    </AnimatePresence>
  );
}
