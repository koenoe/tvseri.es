/**
 * The landing template: what the six Discover landings share.
 * A landing page is
 *
 * ```tsx
 * <LandingPage ground="#1c1916">
 *   <Suspense fallback={<LandingHeroSkeleton crumb={crumb} facts={4} glow={GLOW} />}>
 *     <KindHero params={params} />          // the route's own hero, built from the parts below
 *   </Suspense>
 *   <Suspense fallback={<GenreSectionsSkeleton />}>
 *     <KindSections params={params} />      // <LandingSections> with slots, ending in <LandingEndCard>
 *   </Suspense>
 * </LandingPage>
 *
 * // KindHero: the crumb, the title from the slug and the data blocks
 * <LandingHero labelledBy="kind-title" aside={<Suspense fallback={<SpotlightSkeleton />}><KindTile /></Suspense>}>
 *   <KindCrumb />
 *   <LandingTitle id="kind-title">{titleFromSlug}</LandingTitle>
 *   <Suspense fallback={<LandingHeroDetailsSkeleton facts={4} />}>
 *     <KindHeroDetails slug={slug} />       // its skeleton again for `Unavailable`
 *   </Suspense>
 * </LandingHero>
 * ```
 *
 * Genre, decade and Duration prerender every slug, their hero and rows
 * read at build from `use cache` loaders; theme, network, country and
 * language prerender none (`everyLanding`), so their shell is the frame and
 * the skeletons and the rest streams in per request. Every block that
 * calls the API is its own Server Component in a `<Suspense>` (plus a slot's
 * error boundary: `LandingRowSlot` for a poster row, `GuardedSection` for any
 * other section) and draws its skeleton when a loader returns `Unavailable`;
 * `LandingRow` does so itself. Import from here in Server Components only
 * (some parts are `server-only`). The per-kind hero lives in its route
 * folder; facts only through `getLandingFacts`.
 */

export { END_LINE, INDEX_END_LINE } from '@/lib/discover/endLines';
export {
  formatSeasons,
  formatShows,
  keywordLabel,
} from '@/lib/discover/format';
export type { RowLoader } from '@/lib/discover/landing/planRow';
export { toRowShow } from '@/lib/discover/landing/types';
export { default as LandingChipRow } from './LandingChipRow';
export { default as LandingEndCard } from './LandingEndCard';
export {
  LandingChips,
  LandingCrumb,
  LandingFacts,
  LandingHero,
  LandingLine,
  LandingTitle,
  PlainHeroFrame,
  TITLE_SPACE,
} from './LandingHero';
export { default as LandingPage, LandingShell } from './LandingPage';
export { default as LandingRow } from './LandingRow';
export {
  LandingRowSlot,
  LandingSections,
} from './LandingSections';
export {
  default as LandingShowCount,
  LandingShowCountSkeleton,
} from './LandingShowCount';
export {
  default as LandingShowGrid,
  LandingShowGridSkeleton,
} from './LandingShowGrid';
export { default as LandingStart } from './LandingStart';
export { default as RankedList } from './RankedList';
export { default as Spotlight } from './Spotlight';
export {
  LandingHeroDetailsSkeleton,
  LandingHeroSkeleton,
  type PlaceholderLook,
  PlainHeadingSkeleton,
  RankedListSkeleton,
  SectionPlaceholder,
  SpotlightSkeleton,
  TitleLineGhost,
  WhereToStartSkeleton,
} from './skeletons';
export { default as WhereToStart } from './WhereToStart';
