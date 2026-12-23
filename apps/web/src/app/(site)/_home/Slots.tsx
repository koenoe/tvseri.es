import { isIfYouLikedDay } from '@tvseri.es/utils';
import { type ReactNode, Suspense } from 'react';

import GuardedSection from '@/components/ui/row/GuardedSection';
import RowSkeleton from '@/components/ui/row/RowSkeleton';
import { HOME_SUBTITLE, HOME_TITLE, topPicksTitle } from '@/lib/home/homeCopy';
import { getFeatureSlot, getSharedRows, getToySlot } from '@/lib/home/loaders';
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
  FeatureSection,
  HIDDEN_GEMS_GLYPH,
  HiddenGemsSection,
  NewThisWeekSection,
  PickOneSection,
  PremieresSection,
  SpotlightSection,
  TopPicksSection,
  ToySection,
} from './Sections';
import {
  BecauseYouWatchedSkeleton,
  BingeWallSkeleton,
  CONTINUE_RESERVE,
  ContinueSkeleton,
  FeatureSkeleton,
  MoreGenreSkeleton,
  SetupSkeleton,
  SIGNED_IN_ROW_CAPTION,
  SpotlightSkeleton,
  ThisWeekSkeleton,
  ToySkeleton,
} from './Skeletons';

type DayProps = Readonly<{ day: string }>;

/**
 * Each placeholder takes the size of what the slot really draws
 * (`getFeatureSlot`, `getToySlot`: the section's own cached read), also when
 * the planned kind fell through; the section fails over the same node, so a
 * failure moves nothing. Each slot waits for its own read only: the rest of the
 * page renders meanwhile.
 */
async function FeatureSlot({ day }: DayProps) {
  const slot = await getFeatureSlot(day);
  const placeholder = <FeatureSkeleton count={slot.count} kind={slot.kind} />;
  return (
    <GuardedSection
      fallback={placeholder}
      id="feature"
      placeholder={placeholder}
      title={HOME_TITLE.feature}
    >
      <FeatureSection day={day} placeholder={placeholder} />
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

/** Signed in, "If you liked X" takes it on its days */
async function ToySlot({ day }: DayProps) {
  const kind = await getToySlot(day);
  const ifYouLiked = isIfYouLikedDay(day);
  const placeholder = <ToySkeleton ifYouLiked={ifYouLiked} kind={kind} />;
  return (
    <GuardedSection
      fallback={placeholder}
      id="toy"
      placeholder={placeholder}
      title={HOME_TITLE.toy}
    >
      <ToySection day={day} placeholder={placeholder} />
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
  const hiddenGems = (
    <RowSkeleton
      id="hidden-gems"
      look="home"
      name="hidden-gems"
      subtitle={HOME_SUBTITLE['hidden-gems']}
      subtitleGlyph={HIDDEN_GEMS_GLYPH}
      title={HOME_TITLE['hidden-gems']}
    />
  );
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
    feature: <FeatureSlot day={day} />,
    'hidden-gems': (
      <GuardedSection
        fallback={hiddenGems}
        id="hidden-gems"
        look="home"
        subtitle={HOME_SUBTITLE['hidden-gems']}
        subtitleGlyph={HIDDEN_GEMS_GLYPH}
        title={HOME_TITLE['hidden-gems']}
      >
        <HiddenGemsSection day={day} placeholder={hiddenGems} />
      </GuardedSection>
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
    toy: <ToySlot day={day} />,
  };
}
