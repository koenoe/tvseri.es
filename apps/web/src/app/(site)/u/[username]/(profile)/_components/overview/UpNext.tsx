import EmptyState from '@/components/ui/empty/EmptyState';
import { ghostCircle, PULSE } from '@/components/ui/ghost/ghosts';
import { playGlyph } from '@/components/ui/icon/glyphs';
import Dot from '@/components/ui/lane/Dot';
import SectionHead from '@/components/ui/section/SectionHead';
import SectionHeadGhost from '@/components/ui/section/SectionHeadGhost';
import { loadUpNextArt } from '@/components/up-next/loadUpNextArt';
import UpNextCardGhost from '@/components/up-next/UpNextCardGhost';
import cn from '@/lib/cn';
import { isNewToViewer } from '@/lib/marking/librarySets';
import { loadSeriesOrNull } from '@/lib/series/loaders';
import { loadViewerLibrary } from '../../_data/library';
import { loadOverview } from '../../_data/overview';
import type { Profile } from '../../_data/profile';
import LiveOwnerHero from './up-next/LiveOwnerHero';
import { type HeroPick, loadPicks } from './up-next/loadUpNext';
import PickHero from './up-next/PickHero';
import PickSwitcher from './up-next/PickSwitcher';
import PickUnavailable from './up-next/PickUnavailable';
import UpNextHint from './up-next/UpNextHint';
import VisitorHero from './up-next/VisitorHero';

/** The section's heading id */
const UP_NEXT_HEADING = 'up-next';

/** The owner's hero and the show that takes its place when it is caught up */
const OWNER_ITEMS = 2;

/** A visitor reads it as Watching now */
const upNextTitle = (visitor: boolean) =>
  visitor ? 'Watching now' : 'Up next';

/**
 * With nothing in progress the owner gets a dimmed pick, a visitor the calm
 * empty line.
 */
export default async function UpNext({
  profile,
}: Readonly<{ profile: Profile }>) {
  const overview = await loadOverview(profile);
  const item = overview.upNext[0];
  const visitor = profile.viewer === 'visitor';
  const title = upNextTitle(visitor);
  const username = profile.user.username;

  if (!item) {
    const picks = visitor ? [] : await loadPicks(profile);
    // the empty line, not a card: the next visit's placeholder (`UpNextHint`)
    const emptyLine = picks !== null && picks.length === 0;
    return (
      <Frame emptyLine={emptyLine} hollow title={title} username={username}>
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
    const empty = <UpNextEmpty visitor={false} />;
    return (
      <Frame emptyLine={false} title={title} username={username}>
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
    <Frame emptyLine={false} title={title} username={username}>
      <VisitorHero isNew={isNew} item={item} now={now} series={series} />
    </Frame>
  );
}

function Frame({
  children,
  emptyLine,
  hollow,
  title,
  username,
}: Readonly<{
  children: React.ReactNode;
  /** It loaded as the empty line (`UpNextEmpty`) */
  emptyLine: boolean;
  hollow?: boolean;
  title: string;
  /** Whose profile: the hint is kept per profile */
  username: string;
}>) {
  return (
    <section aria-labelledby={UP_NEXT_HEADING} className="flex flex-col gap-6">
      <SectionHead
        id={UP_NEXT_HEADING}
        leading={<Dot hollow={hollow} tone="cyan" />}
        title={title}
      />
      {children}
      <UpNextHint empty={emptyLine} profile={username} />
    </section>
  );
}

/**
 * Nothing in progress: the calm empty line (#1021: its own height, not the
 * card's). Its copy is fixed, so the placeholder draws it as it is.
 */
function UpNextEmpty({ visitor }: Readonly<{ visitor: boolean }>) {
  return (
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
  const fallback = <UpNextEmpty visitor={visitor} />;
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

/** The card, unless this profile loaded as the empty line here last (`data-up-next`) */
const CARD_GHOST = cn(PULSE, '[html[data-up-next=empty]_&]:hidden');
const EMPTY_GHOST = 'hidden [html[data-up-next=empty]_&]:block';

export function UpNextSkeleton({ visitor }: Readonly<{ visitor: boolean }>) {
  const title = upNextTitle(visitor);
  return (
    <div aria-hidden="true" className="flex flex-col gap-6">
      <SectionHeadGhost alone title={title} />
      <div className={CARD_GHOST}>
        <UpNextCardGhost actions={ACTION} />
      </div>
      <div className={EMPTY_GHOST}>
        <UpNextEmpty visitor={visitor} />
      </div>
    </div>
  );
}

/** The owner's Up next before it streams in */
export const OwnerUpNextSkeleton = () => <UpNextSkeleton visitor={false} />;
