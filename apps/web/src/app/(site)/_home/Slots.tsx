import { type ReactNode, Suspense } from 'react';

import GuardedSection from '@/components/ui/row/GuardedSection';
import RowSkeleton from '@/components/ui/row/RowSkeleton';
import { HOME_TITLE, topPicksTitle } from '@/lib/home/homeCopy';
import { getSharedRows, getStillsSlot } from '@/lib/home/loaders';
import type { HomeSlot } from '@/lib/home/order';
import { NewThisWeekSkeleton } from './new-this-week/NewThisWeekRow';
import {
  BecauseYouWatchedSection,
  ContinueWatchingSlot,
  MoreGenreSection,
  SetupSlot,
  ThisWeekSection,
} from './Personal';
import PickGhost from './pick/PickGhost';
import { PremieresSkeleton } from './premieres/PremieresRow';
import {
  BingeWallSection,
  NewThisWeekSection,
  PickOneSection,
  PremieresSection,
  SpotlightSection,
  StillsSection,
  TopPicksSection,
  WhatsOnSection,
} from './Sections';
import {
  BecauseYouWatchedSkeleton,
  BingeWallSkeleton,
  CONTINUE_RESERVE,
  ContinueSkeleton,
  MoreGenreSkeleton,
  SetupSkeleton,
  SIGNED_IN_ROW_CAPTION,
  SpotlightSkeleton,
  StillsSkeleton,
  ThisWeekSkeleton,
  WhatsOnSkeleton,
} from './Skeletons';

type DayProps = Readonly<{ day: string }>;

/**
 * The placeholder takes the size of what the slot really draws (the section's
 * own cached read); the section fails over the same node, so a failure moves
 * nothing. Each slot waits for its own read only: the rest of the page renders
 * meanwhile. The same for the two slots below.
 */
async function StillsSlot({ day }: DayProps) {
  const slot = await getStillsSlot(day);
  const placeholder = <StillsSkeleton count={slot.count} kind={slot.kind} />;
  return (
    <GuardedSection
      fallback={placeholder}
      id="stills"
      placeholder={placeholder}
      title={HOME_TITLE.stills}
    >
      <StillsSection day={day} placeholder={placeholder} />
    </GuardedSection>
  );
}

/** Laid out as everyone's wall is (the same cached read) */
async function BingeWallSlot({ day }: DayProps) {
  const { bingeWall } = await getSharedRows(day);
  const placeholder = <BingeWallSkeleton day={day} walls={bingeWall} />;
  return (
    <GuardedSection
      fallback={placeholder}
      id="binge-wall"
      placeholder={placeholder}
      title={HOME_TITLE['binge-wall']}
    >
      <BingeWallSection day={day} placeholder={placeholder} />
    </GuardedSection>
  );
}

/** Held only on a day with a channel to draw (the same cached read) */
async function WhatsOnSlot({ day }: DayProps) {
  const { whatsOn } = await getSharedRows(day);
  const placeholder = <WhatsOnSkeleton channels={whatsOn} />;
  return (
    <GuardedSection
      fallback={placeholder}
      id="whats-on"
      placeholder={placeholder}
      title={HOME_TITLE['whats-on']}
    >
      <WhatsOnSection day={day} placeholder={placeholder} />
    </GuardedSection>
  );
}

/**
 * Each of Home's slots (`HOME_SLOTS`, which `HomeView` draws in order) as
 * its guarded section: the placeholder it streams in with, the same node
 * the sections that aren't tile rows fail over (a failure moves nothing).
 * The slot is the section's id.
 */
export function homeSlots(day: string): Readonly<Record<HomeSlot, ReactNode>> {
  const topPicks = topPicksTitle(day);
  const spotlight = <SpotlightSkeleton />;
  const topPicksRow = (
    <RowSkeleton id="top-picks" look="home" name="top-picks" title={topPicks} />
  );
  const pick = <PickGhost />;
  const newThisWeek = <NewThisWeekSkeleton />;
  const premieres = <PremieresSkeleton />;
  return {
    'because-you-watched': (
      <GuardedSection
        caption={SIGNED_IN_ROW_CAPTION}
        fallback={<BecauseYouWatchedSkeleton />}
        id="because-you-watched"
        title={HOME_TITLE['because-you-watched']}
      >
        <BecauseYouWatchedSection day={day} />
      </GuardedSection>
    ),
    'binge-wall': <BingeWallSlot day={day} />,
    // Finish setting up in its own hole, so its read doesn't hold Continue
    // watching back; it draws nothing when closed, so no gap is left
    'continue-watching': (
      <>
        <Suspense fallback={<SetupSkeleton />}>
          <SetupSlot />
        </Suspense>
        <GuardedSection
          fallback={<ContinueSkeleton />}
          id="continue-watching"
          reserve={CONTINUE_RESERVE}
          title={HOME_TITLE['continue-watching']}
        >
          <ContinueWatchingSlot />
        </GuardedSection>
      </>
    ),
    'more-genre': (
      <GuardedSection
        caption={SIGNED_IN_ROW_CAPTION}
        fallback={<MoreGenreSkeleton />}
        id="more-genre"
        tiles="backdrop"
        title={HOME_TITLE['more-genre']}
      >
        <MoreGenreSection day={day} />
      </GuardedSection>
    ),
    'new-this-week': (
      <GuardedSection
        fallback={newThisWeek}
        id="new-this-week"
        placeholder={newThisWeek}
        title={HOME_TITLE['new-this-week']}
      >
        <NewThisWeekSection day={day} placeholder={newThisWeek} />
      </GuardedSection>
    ),
    'pick-one': (
      <GuardedSection
        fallback={pick}
        id="pick-one"
        placeholder={pick}
        title={HOME_TITLE['pick-one']}
      >
        <PickOneSection day={day} placeholder={pick} />
      </GuardedSection>
    ),
    premieres: (
      <GuardedSection
        fallback={premieres}
        id="premieres"
        placeholder={premieres}
        title={HOME_TITLE.premieres}
      >
        <PremieresSection day={day} placeholder={premieres} />
      </GuardedSection>
    ),
    spotlight: (
      <GuardedSection
        fallback={spotlight}
        id="spotlight"
        placeholder={spotlight}
        title={HOME_TITLE.spotlight}
      >
        <SpotlightSection day={day} placeholder={spotlight} />
      </GuardedSection>
    ),
    stills: <StillsSlot day={day} />,
    'this-week': (
      <GuardedSection
        fallback={<ThisWeekSkeleton />}
        id="this-week"
        look="home"
        title={HOME_TITLE['this-week']}
      >
        <ThisWeekSection />
      </GuardedSection>
    ),
    'top-picks': (
      <GuardedSection
        fallback={topPicksRow}
        id="top-picks"
        look="home"
        title={topPicks}
      >
        <TopPicksSection day={day} placeholder={topPicksRow} />
      </GuardedSection>
    ),
    'whats-on': <WhatsOnSlot day={day} />,
  };
}
