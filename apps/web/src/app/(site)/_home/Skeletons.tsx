import type { ToyKind } from '@tvseri.es/utils';
import type { ReactNode } from 'react';
import SetupRowGhost from '@/components/setup/SetupRowGhost';
import PageDotsGhost from '@/components/ui/dots/PageDotsGhost';
import { PULSE } from '@/components/ui/ghost/ghosts';
import { PAGE_COLUMN } from '@/components/ui/page/pageColumn';
import { GHOST_LOOK, type GhostCaption } from '@/components/ui/row/RowGhosts';
import RowSkeleton from '@/components/ui/row/RowSkeleton';
import {
  SIGNED_IN_PROPS,
  SIGNED_OUT_PROPS,
} from '@/components/ui/viewer/reveal';
import { isUnavailable } from '@/lib/cache/unavailable';
import cn from '@/lib/cn';
import type { TimedWall } from '@/lib/home/bingeWall/places';
import type { FeatureSlotKind, SharedRows } from '@/lib/home/loaders';
import BingeWallGhost from './binge-wall/BingeWallGhost';
import ArchiveGhost from './feature/archive/ArchiveGhost';
import DidYouKnowGhost from './feature/didYouKnow/DidYouKnowGhost';
import StillsGhost from './feature/stills/StillsGhost';
import ContinueGhost from './personal/ContinueGhost';
import {
  SYNC_STRIP_ALONE,
  SYNC_STRIP_ALONE_WIDTH,
} from './personal/continueLayout';
import { ThisWeekEmptyGhost } from './personal/SetupEmpty';
import SyncStripGhost from './personal/SyncStripGhost';
import ThisWeekGhost from './personal/ThisWeekGhost';
import CountdownGhost from './premieres/CountdownGhost';
import {
  SLIDE_BODY,
  SPOTLIGHT_DOTS,
  SPOTLIGHT_STAGE,
  SPOTLIGHT_TEXT_FRAME,
} from './spotlight/slideFrame';
import ConnectedByGhost from './toy/connected-by/ConnectedByGhost';
import IfYouLikedGhost from './toy/if-you-liked/IfYouLikedGhost';
import VersusGhost from './toy/versus/VersusGhost';
import WhatsOnGhost from './toy/whats-on/WhatsOnGhost';
import WhereSetGhost from './toy/where-set/WhereSetGhost';

/**
 * Each mirrors the component that replaces it, with its static copy as real
 * text, so the content fills in instead of swapping in, and nothing below moves
 * (measured at 1440 and 390, `e2e/placeholders-home.spec.ts`).
 */

const GHOST = GHOST_LOOK.loading;

/** The rank's outline label (`Badge` label) */
const RANK_BAR = cn('h-6 w-44 rounded-full', GHOST);
const TITLE_BOX = cn(
  'block h-[70px] w-[200px] rounded-8 md:mb-6 md:h-[100px] md:w-[320px]',
  GHOST,
);
const META_BAR = cn('h-3 w-56 rounded-4', GHOST);
const HOOK_BAR = cn('h-3 w-64 rounded-4 md:w-96', GHOST);

/**
 * A new viewer (`data-home="new"`, `htmlHints.ts`) has none of the
 * signed-in rows or cards that start from their library: the signed-out
 * placeholder is theirs, the signed-in one is not (`!` beats the pre-paint
 * rule, `reveal.ts`)
 */
const TOY_FOR_NEW_VIEWER = 'contents [html[data-home=new]_&]:contents!';
const NOT_FOR_NEW_VIEWER = 'hidden [html[data-home=new]_&]:hidden!';

/**
 * The spotlight's stage in the page colour (the ground behind it is the
 * page's), on the slide's own frame (`slideFrame.ts`), so the text lands on its
 * ghosts.
 */
export function SpotlightSkeleton() {
  return (
    <div aria-hidden className={SPOTLIGHT_STAGE} data-placeholder="spotlight">
      <div className={SPOTLIGHT_TEXT_FRAME}>
        <div className="relative mx-auto h-full max-w-page">
          <div className={SLIDE_BODY}>
            <span className="mb-2 flex h-6 items-center md:mb-6">
              <span className={RANK_BAR} />
            </span>
            <span className={TITLE_BOX} />
            <span className="flex h-5 items-center md:mb-4">
              <span className={META_BAR} />
            </span>
            <span className="flex h-7 items-center">
              <span className={HOOK_BAR} />
            </span>
          </div>
          <div className={SPOTLIGHT_DOTS}>
            <PageDotsGhost count={10} fill={GHOST} />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Each toy's placeholder, frame included: the toys have no title above
 * them (What's on and Connected by carry their label inside, Where are they
 * set? a hidden heading)
 */
const TOY_GHOST: Readonly<Record<ToyKind, () => ReactNode>> = {
  'connected-by': ConnectedByGhost,
  versus: VersusGhost,
  'whats-on': WhatsOnGhost,
  'where-set': WhereSetGhost,
};

/** Today's feature: the kind the slot draws today (`getFeatureSlot`), none when it draws nothing */
export function FeatureSkeleton({
  count = null,
  kind,
}: Readonly<{
  /** the stills or the Countdown's premieres the day draws (`getFeatureSlot`) */
  count?: number | null;
  kind: FeatureSlotKind | null;
}>) {
  if (!kind) {
    return null;
  }
  if (kind === 'countdown') {
    return <CountdownGhost count={count} />;
  }
  // frame included: each block carries its label, no title above
  if (kind === 'archive') {
    return <ArchiveGhost />;
  }
  if (kind === 'stills') {
    return <StillsGhost count={count} />;
  }
  return <DidYouKnowGhost />;
}

/** Walls of the usual lengths, for the failed state: that day's couldn't be read */
const USUAL_WALLS: ReadonlyArray<TimedWall> = [
  {
    key: 'tonight',
    picks: [{ minutes: 240 }, { minutes: 210 }, { minutes: 180 }],
  },
  {
    key: 'weekend',
    picks: [
      { minutes: 500 },
      { minutes: 460 },
      { minutes: 420 },
      { minutes: 380 },
    ],
  },
  {
    key: 'month',
    picks: [
      { minutes: 2800 },
      { minutes: 2500 },
      { minutes: 2100 },
      { minutes: 1700 },
    ],
  },
  {
    key: 'season',
    picks: [
      { minutes: 4700 },
      { minutes: 4300 },
      { minutes: 4000 },
      { minutes: 3600 },
    ],
  },
];

/** What to binge, laid out as everyone's is; nothing when there is no wall */
export function BingeWallSkeleton({
  day,
  walls,
}: Readonly<{ day: string; walls: SharedRows['bingeWall'] }>) {
  const laidOut = isUnavailable(walls) ? USUAL_WALLS : walls;
  return <BingeWallGhost day={day} walls={laidOut} />;
}

/**
 * Today's toy: the kind of the day is known (`toyKindOfDay`). On "If you
 * liked" days a signed-in viewer's slot is that card instead (the display
 * cookie says who is signed in before the first paint), so both are in the
 * shell and the viewer's is shown. A new viewer (`data-home="new"`, an
 * empty library on this browser) has no show to start that card from, so
 * their slot is the toy's.
 */
export function ToySkeleton({
  ifYouLiked,
  kind,
}: Readonly<{ ifYouLiked: boolean; kind: ToyKind | null }>) {
  const Placeholder = kind ? TOY_GHOST[kind] : null;
  const toy = Placeholder ? <Placeholder /> : null;
  if (!ifYouLiked) {
    return toy;
  }
  return (
    <>
      <div {...SIGNED_OUT_PROPS} className={TOY_FOR_NEW_VIEWER}>
        {toy}
      </div>
      <div {...SIGNED_IN_PROPS} className={NOT_FOR_NEW_VIEWER}>
        <IfYouLikedGhost />
      </div>
    </>
  );
}

/**
 * Continue watching's failed state takes the space its placeholder held
 * (`RowError`'s slots box: the placeholder's panel less the error's own
 * header and the row's rail padding, 24px), so a failure moves nothing below
 * it (`e2e/home-continue.spec.ts` measures it)
 */
export const CONTINUE_RESERVE =
  'min-h-[590px] md:min-h-[822px] lg:min-h-[420px]';

/**
 * Finish setting up's place before it streams in: held while it was open on
 * the viewer's last visit here (`data-setup`, `SetupRowGhost`), else nothing
 */
export const SetupSkeleton = () => <SetupRowGhost className={PAGE_COLUMN} />;

/**
 * What the slot drew on the viewer's last visit here (`htmlHints.ts`; else as
 * their library says), shown before the first paint: Continue watching, or
 * nothing (an empty Up next, and everyone signed out), but a first sync's
 * strip alone (`data-home-strip`).
 */
const STRIP_ALONE_GHOST = cn(SYNC_STRIP_ALONE_WIDTH, PULSE);

export function ContinueSkeleton() {
  return (
    <>
      <div className="hidden [html[data-home-slot=continue]_&]:block">
        <ContinueGhost />
      </div>
      {/* without the row, a first sync's strip in its place */}
      <div
        aria-hidden
        className="hidden [html[data-home-slot=none][data-home-strip]_&]:block"
        data-placeholder="sync-strip-alone"
      >
        <div className={SYNC_STRIP_ALONE}>
          <SyncStripGhost className={STRIP_ALONE_GHOST} />
        </div>
      </div>
    </>
  );
}

/** The signed-in rows' line under each tile; their error keeps it too (`GuardedSection`) */
export const SIGNED_IN_ROW_CAPTION = 'meta' satisfies GhostCaption;

/**
 * A signed-in viewer's row (Because you watched, More {genre}): its space is
 * held for them (shown before the first paint, `viewerHintsScript`), nothing for
 * everyone else. A new viewer (`data-home="new"`, an empty library on this
 * browser) has no such rows, so they hold nothing either: the page is the
 * height it ends at. The title comes with the data, so it is a bar; the caption
 * is the one meta line the loaded tile draws.
 */
function SignedInRowSkeleton({
  id,
  tiles,
}: Readonly<{ id: string; tiles?: 'backdrop' }>) {
  return (
    <div {...SIGNED_IN_PROPS} className={NOT_FOR_NEW_VIEWER}>
      <RowSkeleton
        caption={SIGNED_IN_ROW_CAPTION}
        id={id}
        look="home"
        name={id}
        tiles={tiles}
        title="Loading"
        titleGhost
      />
    </div>
  );
}

export const BecauseYouWatchedSkeleton = () => (
  <SignedInRowSkeleton id="because-you-watched" />
);

/** Nor for a viewer whose week was empty on their last visit (`data-home-week`) */
const THIS_WEEK_HELD = cn(
  NOT_FOR_NEW_VIEWER,
  '[html[data-home-week=none]_&]:hidden!',
);

/**
 * While setup is open, an empty week draws its empty state: held when the
 * week was empty last time, or for a new viewer before any week is known
 */
const THIS_WEEK_EMPTY_HELD =
  'hidden [html[data-setup][data-home-week=none]_&]:block [html[data-setup][data-home=new]:not([data-home-week])_&]:block';

/**
 * Held for a signed-in viewer who isn't new (as their rows above) and whose
 * last known week had tickets; its empty state while setup is open; nothing
 * for everyone else
 */
export function ThisWeekSkeleton() {
  return (
    <>
      <div {...SIGNED_IN_PROPS} className={THIS_WEEK_HELD}>
        <ThisWeekGhost />
      </div>
      <div className={THIS_WEEK_EMPTY_HELD}>
        <ThisWeekEmptyGhost />
      </div>
    </>
  );
}

export const MoreGenreSkeleton = () => (
  <SignedInRowSkeleton id="more-genre" tiles="backdrop" />
);
