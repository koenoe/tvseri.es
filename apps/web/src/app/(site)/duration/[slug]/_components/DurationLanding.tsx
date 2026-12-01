import { hasEnoughPosters } from '@tvseri.es/constants';
import {
  DURATION_BUCKETS,
  type DurationBucket,
  EXACT_COUNT_BUCKETS,
} from '@tvseri.es/schemas';
import { notFound } from 'next/navigation';
import { type ReactNode, Suspense } from 'react';

import { DEFAULT_PAGE_COLOR } from '@/components/background/pageColor';
import { clockGlyph, seasonGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import GuardedSection from '@/components/ui/row/GuardedSection';
import RowError from '@/components/ui/row/RowError';
import { isUnavailable } from '@/lib/cache/unavailable';
import { pluralCapped } from '@/lib/format/text';

import {
  getDurationPage,
  getDurationTiles,
} from '../../../_discover/data/duration';
import { DURATION_TILES } from '../../../_discover/data/durationTiles';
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
import { toGridShow } from './gridShow';
import { loadMoreDuration } from './loadMoreDuration';

const TITLE_ID = 'duration-title';
const LIST_ID = 'duration-list';
/** The page's heading names the list: this only names the grid for screen readers */
const LIST_TITLE = 'All shows';

/** The page's ground: the site's own (a length has no colour of its own) */
const GROUND = DEFAULT_PAGE_COLOR;

const crumb = <LandingCrumb href="/discover#duration" label="Duration" />;

/** The length a slug names, or null */
export const durationEntryOf = (slug: string) =>
  DURATION_BUCKETS.includes(slug as DurationBucket)
    ? DURATION_TILES[slug as DurationBucket]
    : null;

function HeroFrame({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <PlainHeroFrame crumb={crumb} labelledBy={TITLE_ID}>
      {children}
    </PlainHeroFrame>
  );
}

const listSkeleton = (
  <LandingShowGridSkeleton id={LIST_ID} title={LIST_TITLE} titleHidden />
);

/** The page before the slug is known: no colour of its own, the frame and every section's place */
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
 * How many series fit, from the hub's tiles (`GET /duration`, cached): only
 * where TMDB counts them exactly (three of the five are estimates scaled
 * from a sample, never printed as a number)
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
  const { noun } = DURATION_TILES[bucket];
  return (
    <MetaItem icon={seasonGlyph}>
      {pluralCapped(tile.count, noun, noun)}
    </MetaItem>
  );
}

/**
 * Every show of the length, most watched first: the first page here, the
 * rest as the reader scrolls (`loadMoreDuration`). Under `MIN_POSTERS` the list
 * steps aside, like a poster row does.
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
  const nextCursor = page.nextPage === null ? null : String(page.nextPage);
  return (
    <LandingShowGrid
      id={LIST_ID}
      nextCursor={nextCursor}
      readPage={readPage}
      shows={page.items.map(toGridShow)}
      title={LIST_TITLE}
      titleHidden
    />
  );
}

/** "Under 6 hours" → "That’s under 6 hours"; "The long haul" → "That’s the long haul" */
const endTitle = (name: string) =>
  `That’s ${name.charAt(0).toLowerCase()}${name.slice(1)}`;

/**
 * `/duration/{length}`: the length's name, its range and count, one plain
 * line, then every series that fits as a poster grid, and the end card.
 */
export default async function DurationLanding({
  params,
}: Readonly<{ params: Promise<{ slug: string }> }>) {
  const { slug } = await params;
  const entry = durationEntryOf(slug);
  if (!entry) {
    notFound();
  }
  const bucket = slug as DurationBucket;
  const hasRange = entry.range !== entry.name;
  const hasCount = EXACT_COUNT_BUCKETS.has(bucket);
  const end = endTitle(entry.name);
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
            {hasRange ? (
              <MetaItem icon={clockGlyph}>{entry.range}</MetaItem>
            ) : null}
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
