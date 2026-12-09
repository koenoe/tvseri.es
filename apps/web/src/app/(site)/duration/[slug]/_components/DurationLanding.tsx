import { hasEnoughPosters } from '@tvseri.es/constants';
import { type DurationBucket, EXACT_COUNT_BUCKETS } from '@tvseri.es/schemas';
import { notFound } from 'next/navigation';
import { type ReactNode, Suspense } from 'react';

import { DEFAULT_PAGE_COLOR } from '@/components/background/pageColor';
import { clockGlyph, seasonGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import GuardedSection from '@/components/ui/row/GuardedSection';
import RowError from '@/components/ui/row/RowError';
import { isUnavailable } from '@/lib/cache/unavailable';
import {
  getDurationPage,
  getDurationTiles,
} from '@/lib/discover/data/duration';
import {
  DURATION_LIST_TITLE,
  durationCount,
  durationEnd,
  durationEntryOf,
  durationRange,
} from '@/lib/discover/duration/durationCopy';
import { LANDING_CRUMB } from '@/lib/discover/landingCopy';
import {
  END_LINE,
  LandingCrumb,
  LandingEndCard,
  LandingLine,
  LandingPage,
  LandingSections,
  LandingShell,
  LandingShowCountSkeleton,
  LandingShowGrid,
  LandingShowGridSkeleton,
  LandingTitle,
  PlainHeadingSkeleton,
  PlainHeroFrame,
} from '../../../_discover/landing';
import { durationCursor } from './durationCursor';
import { toGridShow } from './gridShow';
import { loadMoreDuration } from './loadMoreDuration';

const TITLE_ID = 'duration-title';
const LIST_ID = 'duration-list';
const LIST_TITLE = DURATION_LIST_TITLE;

/** The page's ground: the site's own (a length has no colour of its own) */
const GROUND = DEFAULT_PAGE_COLOR;

const crumb = <LandingCrumb {...LANDING_CRUMB.duration} />;

function HeroFrame({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <PlainHeroFrame crumb={crumb} labelledBy={TITLE_ID}>
      {children}
    </PlainHeroFrame>
  );
}

const listSkeleton = (
  <LandingShowGridSkeleton id={LIST_ID} title={LIST_TITLE} />
);

/** The page before the slug is known */
export function DurationLandingShell() {
  return (
    <LandingShell>
      <HeroFrame>
        <PlainHeadingSkeleton id={TITLE_ID} />
      </HeroFrame>
      <LandingSections placeholder>
        {listSkeleton}
        <LandingEndCard line={END_LINE.duration} title="" titleGhost />
      </LandingSections>
    </LandingShell>
  );
}

/**
 * From the hub's tiles (`GET /duration`, cached): only where TMDB counts them
 * exactly (three of the five are estimates scaled from a sample, never printed
 * as a number)
 */
async function DurationCount({ bucket }: Readonly<{ bucket: DurationBucket }>) {
  const tiles = await getDurationTiles();
  const tile = isUnavailable(tiles)
    ? undefined
    : tiles.find((item) => item.bucket === bucket);
  if (!tile) {
    return <LandingShowCountSkeleton look="failed" />;
  }
  if (!tile.exact) {
    return null;
  }
  return (
    <MetaItem icon={seasonGlyph}>{durationCount(bucket, tile.count)}</MetaItem>
  );
}

/**
 * The first page here, the rest as the reader scrolls (`loadMoreDuration`).
 * Under `MIN_POSTERS` the list steps aside, like a poster row does.
 */
async function DurationShows({ bucket }: Readonly<{ bucket: DurationBucket }>) {
  const page = await getDurationPage(bucket);
  if (isUnavailable(page)) {
    return <RowError id={LIST_ID} state="unavailable" title={LIST_TITLE} />;
  }
  if (!hasEnoughPosters(page.items.length)) {
    return null;
  }
  const readPage = loadMoreDuration.bind(null, bucket);
  const nextCursor = durationCursor(page.nextPage);
  return (
    <LandingShowGrid
      id={LIST_ID}
      nextCursor={nextCursor}
      readPage={readPage}
      shows={page.items.map(toGridShow)}
      title={LIST_TITLE}
    />
  );
}

export default async function DurationLanding({
  params,
}: Readonly<{ params: Promise<{ slug: string }> }>) {
  const { slug } = await params;
  const entry = durationEntryOf(slug);
  if (!entry) {
    notFound();
  }
  const bucket = slug as DurationBucket;
  const range = durationRange(entry);
  const hasRange = range !== null;
  const hasCount = EXACT_COUNT_BUCKETS.has(bucket);
  const end = durationEnd(entry.name);
  return (
    <LandingPage ground={GROUND}>
      <HeroFrame>
        <LandingTitle id={TITLE_ID} name={entry.name}>
          {entry.name}
        </LandingTitle>
        {/* One season's range is its name, and its count an estimate: then
            the meta line would be empty, so it takes no room at all */}
        {hasRange || hasCount ? (
          <MetaRow className="mt-2">
            {hasRange ? <MetaItem icon={clockGlyph}>{range}</MetaItem> : null}
            {hasCount ? (
              <Suspense fallback={<LandingShowCountSkeleton />}>
                <DurationCount bucket={bucket} />
              </Suspense>
            ) : null}
          </MetaRow>
        ) : null}
        <LandingLine>{entry.about}</LandingLine>
      </HeroFrame>
      <LandingSections>
        <GuardedSection fallback={listSkeleton} id={LIST_ID} title={LIST_TITLE}>
          <DurationShows bucket={bucket} />
        </GuardedSection>
        <LandingEndCard line={END_LINE.duration} title={end} />
      </LandingSections>
    </LandingPage>
  );
}
