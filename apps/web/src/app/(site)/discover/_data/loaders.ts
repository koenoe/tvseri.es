import 'server-only';

import { networkBySlug } from '@tvseri.es/constants';
import { formatGrouped } from '@tvseri.es/utils';
import {
  getLandingCounts,
  landingCountsKey,
} from '@/app/(site)/_discover/data/counts';
import {
  discoverQueryString,
  getDiscoverShows,
} from '@/app/(site)/_discover/data/discover';
import { getDurationTiles } from '@/app/(site)/_discover/data/duration';
import {
  DEFAULT_LOGO_RATIO,
  getNetworkDetails,
} from '@/app/(site)/_discover/data/network';
import { getIndexChips } from '@/app/(site)/_discover/lists/lists';
import { isUnavailable, type Unavailable } from '@/lib/cache/unavailable';
import {
  buildDecadeTiles,
  buildDurationTiles,
  buildLinkTiles,
  countKey,
  type DurationHubTile,
  type HubTileView,
  type TileWordmark,
  wordmarkNetwork,
} from './hubTileModel';
import {
  COUNTRY_TILES,
  type CountSource,
  DECADE_TILES,
  DECADES_BEFORE_1990,
  LANGUAGE_TILES,
  type LinkTileEntry,
  NETWORK_TILES,
  THEME_TILES,
} from './hubTiles';

/**
 * A missing count leaves that line out; the tile stays. Nothing here is
 * cached: the sections render with the page, and an unavailable read is an
 * `unavailable` entry, so the page regenerates without it on a visit 30 s on.
 */
const orNull = <T>(value: T | Unavailable): T | null =>
  isUnavailable(value) ? null : value;

async function loadCounts(sources: ReadonlyArray<CountSource>) {
  const counts = new Map<string, number>();
  const byType = new Map<string, string[]>();
  const queries: string[] = [];
  for (const source of sources) {
    if ('query' in source) {
      queries.push(source.query);
    } else {
      byType.set(source.type, [
        ...(byType.get(source.type) ?? []),
        source.slug,
      ]);
    }
  }
  await Promise.all([
    ...[...byType].map(async ([type, slugs]) => {
      const result = orNull(
        await getLandingCounts(
          type as Exclude<CountSource, { query: string }>['type'],
          landingCountsKey(slugs),
        ),
      );
      for (const [slug, count] of Object.entries(result ?? {})) {
        counts.set(`${type}:${slug}`, count);
      }
    }),
    ...queries.map(async (query) => {
      const result = orNull(
        await getDiscoverShows(
          discoverQueryString(Object.fromEntries(new URLSearchParams(query))),
        ),
      );
      if (result) {
        counts.set(countKey({ query }), result.total);
      }
    }),
  ]);
  return counts;
}

/**
 * The network tiles' wordmarks (TMDB's logos, `getNetworkDetails`, cached
 * `long` and shared with the network landings), by the tile's `href`; a
 * network without a logo, or whose read failed, keeps its name
 */
async function loadWordmarks(entries: ReadonlyArray<LinkTileEntry>) {
  const found = await Promise.all(
    entries.map(async (entry) => {
      const slug = wordmarkNetwork(entry);
      const network = slug ? networkBySlug(slug) : undefined;
      if (!network) {
        return null;
      }
      const details = orNull(await getNetworkDetails(network.id));
      if (!details?.logo) {
        return null;
      }
      const wordmark: TileWordmark = {
        ratio: details.logoRatio ?? DEFAULT_LOGO_RATIO,
        silhouette: details.logoSilhouette,
        src: details.logo,
      };
      return [entry.href, wordmark] as const;
    }),
  );
  return new Map(found.filter((item) => item !== null));
}

async function before1990Count() {
  const counts = orNull(
    await getLandingCounts('decade', landingCountsKey(DECADES_BEFORE_1990)),
  );
  return counts
    ? DECADES_BEFORE_1990.reduce((sum, slug) => sum + (counts[slug] ?? 0), 0)
    : undefined;
}

/** Counts for these entries, keyed by `countKey` */
const countsOf = (entries: ReadonlyArray<LinkTileEntry>) =>
  loadCounts(entries.flatMap((entry) => (entry.count ? [entry.count] : [])));

/**
 * Each section's tiles, read on their own so each section streams and fails
 * on its own. The hand-picked tiles' art is stored (`hubTiles.ts`), so these
 * read only the counts (each cached by its own loader, `medium`), the
 * Duration tiles and the network tiles' wordmarks (`long`); the hub renders
 * them into its static shell. Only Duration can be `Unavailable` (its tiles
 * are the API's); the others lose just their counts (and Network its
 * wordmarks).
 */
export async function getDurationHubTiles(): Promise<
  ReadonlyArray<DurationHubTile> | Unavailable
> {
  const tiles = await getDurationTiles();
  return isUnavailable(tiles) ? tiles : buildDurationTiles(tiles);
}

export async function getDecadeHubTiles(): Promise<ReadonlyArray<HubTileView>> {
  return buildDecadeTiles(DECADE_TILES, await before1990Count());
}

/** Country and language, a pair */
export async function getWhereHubTiles(): Promise<
  Readonly<{
    country: ReadonlyArray<HubTileView>;
    language: ReadonlyArray<HubTileView>;
  }>
> {
  const [counts, countries] = await Promise.all([
    countsOf([...COUNTRY_TILES, ...LANGUAGE_TILES]),
    // the /country index's own list (cached, shared with that page)
    getIndexChips('country'),
  ]);
  const listed = orNull(countries)?.length;
  // "All 61 countries", as many as /country lists; plain without its list
  const allCountries = listed ? `All ${formatGrouped(listed)} countries` : null;
  return {
    country: buildLinkTiles(COUNTRY_TILES, counts).map((tile) =>
      allCountries && tile.href === '/country'
        ? { ...tile, name: allCountries }
        : tile,
    ),
    language: buildLinkTiles(LANGUAGE_TILES, counts),
  };
}

export async function getNetworkHubTiles(): Promise<
  ReadonlyArray<HubTileView>
> {
  const [counts, wordmarks] = await Promise.all([
    countsOf(NETWORK_TILES),
    loadWordmarks(NETWORK_TILES),
  ]);
  return buildLinkTiles(NETWORK_TILES, counts, wordmarks);
}

export async function getThemeHubTiles(): Promise<ReadonlyArray<HubTileView>> {
  return buildLinkTiles(THEME_TILES, await countsOf(THEME_TILES));
}
