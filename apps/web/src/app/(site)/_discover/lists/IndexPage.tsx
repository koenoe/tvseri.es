import { LANDING_SLUGS } from '@tvseri.es/constants';
import { formatGrouped } from '@tvseri.es/utils';
import type { Metadata } from 'next';
import {
  calendarGlyph,
  globeGlyph,
  languageGlyph,
  variantTvGlyph,
} from '@/components/ui/icon/glyphs';
import type { Glyph } from '@/components/ui/icon/types';
import RowErrorBoundary from '@/components/ui/row/RowErrorBoundary';
import { GHOST_LOOK } from '@/components/ui/row/RowGhosts';
import { isUnavailable } from '@/lib/cache/unavailable';
import cn from '@/lib/cn';

import { countryNames } from '../data/countryNames';
import { languageName } from '../data/languageName';

import { INDEX_END_LINE } from '../landing';
import { decadeChips, networkChips } from './indexChips';
import LandingIndex, {
  LandingIndexChips,
  LandingIndexSkeleton,
} from './LandingIndex';
import { getIndexChips } from './lists';

export type IndexKind = 'country' | 'decade' | 'language' | 'network';

type IndexCopy = Readonly<{
  description: string;
  /** the end card's title */
  end: string;
  glyph: Glyph;
  /** the meta line's noun: "60 countries" */
  noun: string;
  title: string;
}>;

const COPY: Readonly<Record<IndexKind, IndexCopy>> = {
  country: {
    description:
      'Every country with its own page on tvseri.es: series by where they were made.',
    end: 'That’s every country',
    glyph: globeGlyph,
    noun: 'countries',
    title: 'Countries',
  },
  decade: {
    description:
      'Every decade with its own page on tvseri.es, from the 1940s to now: series by when they first aired.',
    end: 'That’s every decade',
    glyph: calendarGlyph,
    noun: 'decades',
    title: 'Decades',
  },
  language: {
    description:
      'Every language with its own page on tvseri.es: series by the language they were made in.',
    end: 'That’s every language',
    glyph: languageGlyph,
    noun: 'languages',
    title: 'Languages',
  },
  network: {
    description:
      'Every network with its own page on tvseri.es, from AMC to ZDF.',
    end: 'That’s every network',
    glyph: variantTvGlyph,
    noun: 'networks',
    title: 'Networks',
  },
};

/** An index page's metadata */
export const indexMetadata = (kind: IndexKind): Metadata => ({
  description: COPY[kind].description,
  title: COPY[kind].title,
});

const COUNT_GHOST_CLASS = cn('block h-5 w-24 rounded-8', GHOST_LOOK.loading);

/** The count's place when the list is unavailable: a bar the width of "24 countries" */
const COUNT_GHOST = <span aria-hidden className={COUNT_GHOST_CLASS} />;

/** The landings' English names, A to Z: the chips' labels before the list is known (the list is these, cut by the ones with shows) */
const landingLabels = (kind: ListKind): ReadonlyArray<string> =>
  LANDING_SLUGS[kind]
    .map((slug) =>
      kind === 'country'
        ? countryNames(slug).name
        : (languageName(slug)?.english ?? slug),
    )
    .sort((a, b) => a.localeCompare(b, 'en'));

type ListKind = Exclude<IndexKind, 'decade' | 'network'>;

/** The kinds whose chips are static: no API read */
const STATIC_CHIPS = { decade: decadeChips, network: networkChips } as const;

/** The count; when the list is unavailable, its place stays */
async function Count({ kind }: Readonly<{ kind: ListKind }>) {
  const chips = await getIndexChips(kind);
  if (isUnavailable(chips)) {
    return COUNT_GHOST;
  }
  return `${formatGrouped(chips.length)} ${COPY[kind].noun}`;
}

async function Chips({ kind }: Readonly<{ kind: ListKind }>) {
  const chips = await getIndexChips(kind);
  if (isUnavailable(chips)) {
    const labels = landingLabels(kind);
    return (
      <LandingIndexSkeleton
        labels={labels}
        look="failed"
        title={COPY[kind].title}
      />
    );
  }
  return <LandingIndexChips chips={chips} />;
}

/**
 * `/country`, `/language`, `/network`, `/decade`: every landing of a kind
 * as a chip. Countries and languages are TMDB's list cut by the landing
 * counts (cached loaders, in the prerendered page); networks (`NETWORKS`)
 * and decades are static.
 */
export default function IndexPage({ kind }: Readonly<{ kind: IndexKind }>) {
  const copy = COPY[kind];
  const end = { line: INDEX_END_LINE, title: copy.end };
  if (kind === 'decade' || kind === 'network') {
    const chips = STATIC_CHIPS[kind]();
    const meta = `${formatGrouped(chips.length)} ${copy.noun}`;
    return (
      <LandingIndex
        end={end}
        meta={meta}
        metaGlyph={copy.glyph}
        title={copy.title}
      >
        <LandingIndexChips chips={chips} />
      </LandingIndex>
    );
  }
  // No Suspense around the count and the chips: their cached list is in the
  // prerendered page itself. A streamed boundary would hold the ghost of
  // every landing (all ~250 countries) and swap the list in by script: a
  // slow device paints that ghost, four times the list's height, and the
  // page jumps up when the list lands.
  return (
    <LandingIndex
      end={end}
      meta={<Count kind={kind} />}
      metaGlyph={copy.glyph}
      title={copy.title}
    >
      <RowErrorBoundary id="landing-index" title={copy.title}>
        <Chips kind={kind} />
      </RowErrorBoundary>
    </LandingIndex>
  );
}
