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
import { countryNames } from '@/lib/discover/countryNames';
import { INDEX_COPY, type IndexKind } from '@/lib/discover/indexCopy';
import { languageName } from '@/lib/discover/languageName';
import { decadeChips, networkChips } from '@/lib/discover/lists/indexChips';
import { getIndexChips } from '@/lib/discover/lists/lists';
import { INDEX_END_LINE } from '../landing';
import LandingIndex, {
  LandingIndexChips,
  LandingIndexSkeleton,
} from './LandingIndex';

const INDEX_GLYPHS: Readonly<Record<IndexKind, Glyph>> = {
  country: globeGlyph,
  decade: calendarGlyph,
  language: languageGlyph,
  network: variantTvGlyph,
};

export const indexMetadata = (kind: IndexKind): Metadata => ({
  description: INDEX_COPY[kind].description,
  title: INDEX_COPY[kind].title,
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
  return `${formatGrouped(chips.length)} ${INDEX_COPY[kind].noun}`;
}

async function Chips({ kind }: Readonly<{ kind: ListKind }>) {
  const chips = await getIndexChips(kind);
  if (isUnavailable(chips)) {
    const labels = landingLabels(kind);
    return (
      <LandingIndexSkeleton
        labels={labels}
        look="failed"
        title={INDEX_COPY[kind].title}
      />
    );
  }
  return <LandingIndexChips chips={chips} />;
}

/**
 * Countries and languages are TMDB's list cut by the landing counts (cached
 * loaders, in the prerendered page); networks (`NETWORKS`) and decades are
 * static.
 */
export default function IndexPage({ kind }: Readonly<{ kind: IndexKind }>) {
  const copy = INDEX_COPY[kind];
  const glyph = INDEX_GLYPHS[kind];
  const end = { line: INDEX_END_LINE, title: copy.end };
  if (kind === 'decade' || kind === 'network') {
    const chips = STATIC_CHIPS[kind]();
    const meta = `${formatGrouped(chips.length)} ${copy.noun}`;
    return (
      <LandingIndex end={end} meta={meta} metaGlyph={glyph} title={copy.title}>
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
      metaGlyph={glyph}
      title={copy.title}
    >
      <RowErrorBoundary id="landing-index" title={copy.title}>
        <Chips kind={kind} />
      </RowErrorBoundary>
    </LandingIndex>
  );
}
