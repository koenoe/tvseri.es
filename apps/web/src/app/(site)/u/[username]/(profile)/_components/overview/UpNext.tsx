import EmptyState from '@/components/ui/empty/EmptyState';
import { ghostCircle, PULSE } from '@/components/ui/ghost/ghosts';
import { playGlyph } from '@/components/ui/icon/glyphs';
import Dot from '@/components/ui/lane/Dot';
import SectionHead from '@/components/ui/section/SectionHead';
import SectionHeadGhost from '@/components/ui/section/SectionHeadGhost';
import { loadUpNextArt } from '@/components/up-next/loadUpNextArt';
import UpNextCardGhost from '@/components/up-next/UpNextCardGhost';
import { isNewToViewer } from '@/lib/marking/librarySets';
import { loadSeriesOrNull } from '@/lib/series/loaders';
import { loadViewerLibrary } from '../../_data/library';
import { loadOverview } from '../../_data/overview';
import type { Profile } from '../../_data/profile';
import { OwnerSetupSkeleton } from './OwnerSetup';
import LiveOwnerHero from './up-next/LiveOwnerHero';
import { type HeroPick, loadPicks } from './up-next/loadUpNext';
import PickHero from './up-next/PickHero';
import PickSwitcher from './up-next/PickSwitcher';
import PickUnavailable from './up-next/PickUnavailable';
import VisitorHero from './up-next/VisitorHero';

/** The section's heading id */
const UP_NEXT_HEADING = 'up-next';

/** The owner's hero and the show that takes its place when it is caught up */
const OWNER_ITEMS = 2;

/**
 * A visitor reads it as Watching now. With nothing in progress the owner gets a
 * dimmed pick, a visitor the calm empty line.
 */
export default async function UpNext({
  profile,
}: Readonly<{ profile: Profile }>) {
  const overview = await loadOverview(profile);
  const item = overview.upNext[0];
  const visitor = profile.viewer === 'visitor';
  const title = visitor ? 'Watching now' : 'Up next';

  if (!item) {
    const picks = visitor ? [] : await loadPicks(profile);
    return (
      <Frame hollow title={title}>
        <EmptyPick picks={picks} visitor={visitor} />
      </Frame>
    );
  }

  const now = Date.now();
  if (!visitor) {
    // The next show's art too: it takes the hero when the first is caught up
    const owned = overview.upNext.slice(0, OWNER_ITEMS);
    const art = await Promise.all(
      owned.map(({ seriesId }) => loadUpNextArt(seriesId)),
    );
    const empty = (
      <EmptyState
        glyph={playGlyph}
        sub="Start a series and it opens here."
        title="Nothing in progress"
      />
    );
    return (
      <Frame title={title}>
        <LiveOwnerHero art={art} empty={empty} items={owned} now={now} />
      </Frame>
    );
  }

  const [series, library] = await Promise.all([
    loadSeriesOrNull(item.seriesId),
    loadViewerLibrary(profile),
  ]);
  const isNew = library ? isNewToViewer(library, item.seriesId) : false;
  return (
    <Frame title={title}>
      <VisitorHero isNew={isNew} item={item} now={now} series={series} />
    </Frame>
  );
}

function Frame({
  children,
  hollow,
  title,
}: Readonly<{
  children: React.ReactNode;
  hollow?: boolean;
  title: string;
}>) {
  return (
    <section aria-labelledby={UP_NEXT_HEADING} className="flex flex-col gap-6">
      <SectionHead
        id={UP_NEXT_HEADING}
        leading={<Dot hollow={hollow} tone="cyan" />}
        title={title}
      />
      {children}
    </section>
  );
}

function EmptyPick({
  picks,
  visitor,
}: Readonly<{
  /** null: the pick's source is down */
  picks: ReadonlyArray<HeroPick> | null;
  visitor: boolean;
}>) {
  if (picks === null) {
    return <PickUnavailable />;
  }
  const fallback = (
    <EmptyState
      glyph={playGlyph}
      sub={
        visitor
          ? 'Nothing in progress on their side right now.'
          : 'Start a series and it opens here.'
      }
      title="Nothing in progress"
    />
  );
  if (picks.length === 0) {
    return fallback;
  }
  const cards = picks.map((pick) => (
    <PickHero key={pick.seriesId} pick={pick} />
  ));
  return <PickSwitcher cards={cards} fallback={fallback} />;
}

/** The ⋯ (a visitor's +) */
const ACTION_CIRCLE = ghostCircle();
const ACTION = <span className={ACTION_CIRCLE} />;

export function UpNextSkeleton({ title }: Readonly<{ title: string }>) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-6">
      <SectionHeadGhost alone title={title} />
      <div className={PULSE}>
        <UpNextCardGhost actions={ACTION} />
      </div>
    </div>
  );
}

/** The owner's Up next hole: Finish setting up above Up next */
export const OWNER_UP_NEXT = 'flex flex-col gap-12';

/** The owner's hole before it streams in: the setup row's place (while it was open here), then Up next */
export function OwnerUpNextSkeleton() {
  return (
    <div className={OWNER_UP_NEXT}>
      <OwnerSetupSkeleton />
      <UpNextSkeleton title="Up next" />
    </div>
  );
}
