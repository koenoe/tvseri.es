import { hasEnoughPosters } from '@tvseri.es/constants';
import { DURATION_BUCKETS, type DurationBucket } from '@tvseri.es/schemas';
import { buildBackdropImageUrl, buildPosterImageUrl } from '@tvseri.es/utils';
import {
  DURATION_TILES,
  type DurationTileEntry,
} from '@/app/(site)/_discover/data/durationTiles';
import { pluralCapped } from '@/lib/format/text';
import landingPath from '@/lib/routing/landingPath';
import type {
  CountSource,
  DecadeTileEntry,
  LinkTileEntry,
  TileDress,
} from './hubTiles';

/**
 * A network's wordmark (TMDB's logo), its width / height, and whether it
 * can be drawn white (false: on a light chip, `NetworkWordmark`)
 */
export type TileWordmark = Readonly<{
  src: string;
  ratio: number;
  silhouette: boolean;
}>;

/** What a lens tile draws: name, one meta line, its dress, and the page it opens */
export type LensTileView = Readonly<{
  /** the page it opens; also its key */
  href: string;
  name: string;
  /** a network tile's wordmark, drawn white in the name's place (the name stays its label) */
  wordmark?: TileWordmark;
  line: string;
  /** a count of shows (layers); One weekend keeps its clock */
  lineGlyph: 'clock' | 'layers';
  look:
    | Readonly<{ kind: 'backdrop'; image: string | null; position: string }>
    | Readonly<{ kind: 'deck'; posters: ReadonlyArray<string | null> }>
    | Readonly<{ kind: 'calm' }>;
}>;

/** A Duration tile: its bucket places it on the ruler (`DURATION_TILES[bucket].range`) */
export type DurationLensTile = LensTileView &
  Readonly<{ bucket: DurationBucket }>;

export type Art = Readonly<{
  backdrop: string | null;
  poster: string | null;
}>;

/** The key a count is stored under: `country:gb`, `query:with_origin_country=DK|SE` */
export const countKey = (source: CountSource): string =>
  'query' in source ? `query:${source.query}` : `${source.type}:${source.slug}`;

/** A hand-picked dress: its stored TMDB paths, at the API's default sizes */
const lookOf = (dress: TileDress): LensTileView['look'] => {
  switch (dress.kind) {
    case 'backdrop':
      return {
        image: buildBackdropImageUrl(dress.show.backdrop),
        kind: 'backdrop',
        position: dress.position ?? 'center',
      };
    case 'deck':
      return {
        kind: 'deck',
        posters: dress.shows.map((show) => buildPosterImageUrl(show.poster)),
      };
    default:
      return { kind: 'calm' };
  }
};

const countLine = (count: number | undefined, noun = 'series') =>
  count === undefined ? '' : pluralCapped(count, noun, noun);

/** The network slug of a tile that is one network (its count is the network's), so it can draw its wordmark */
export const wordmarkNetwork = (entry: LinkTileEntry): string | undefined =>
  entry.count && 'type' in entry.count && entry.count.type === 'network'
    ? entry.count.slug
    : undefined;

/**
 * Country, Language, Network and Theme: every tile opens its landing; a
 * network's tile draws its wordmark where `wordmarks` (by `href`) has one
 */
export const buildLinkTiles = (
  entries: ReadonlyArray<LinkTileEntry>,
  counts: ReadonlyMap<string, number>,
  wordmarks: ReadonlyMap<string, TileWordmark> = new Map(),
): ReadonlyArray<LensTileView> =>
  entries.map((entry) => {
    const line =
      entry.line ??
      (entry.count ? countLine(counts.get(countKey(entry.count))) : '');
    const wordmark = wordmarks.get(entry.href);
    return {
      href: entry.href,
      line,
      lineGlyph: 'layers',
      look: lookOf(entry.dress),
      name: entry.name,
      ...(wordmark ? { wordmark } : {}),
    };
  });

/** A decade opens its landing, "Before 1990" every decade (`/decade`) and shows its count */
export const buildDecadeTiles = (
  entries: ReadonlyArray<DecadeTileEntry>,
  before1990: number | undefined,
): ReadonlyArray<LensTileView> =>
  entries.map((entry) => ({
    href: entry.slug ? landingPath('decade', entry.slug) : '/decade',
    line: entry.line ?? countLine(before1990),
    lineGlyph: 'layers',
    look: lookOf(entry.dress),
    name: entry.name,
  }));

/** A Duration tile's landing */
const durationPath = (bucket: DurationBucket): string => `/duration/${bucket}`;

type PreviewShow = Art & Readonly<{ id: number }>;

/** A deck fans three posters */
const DECK = 3;

export type DurationTileInput = Readonly<{
  bucket: DurationBucket;
  count: number;
  /** false: the count is an estimate (the line stands in for it) */
  exact: boolean;
  /** how many shows the tile's list holds */
  listed: number;
  preview: ReadonlyArray<PreviewShow>;
}>;

/** A deck's shows: the first three with a poster, or none under three (the calm tile) */
const deckShows = (preview: ReadonlyArray<PreviewShow>) => {
  const withPosters = preview.filter((show) => show.poster).slice(0, DECK);
  return hasEnoughPosters(withPosters.length) ? withPosters : [];
};

const bucketOrder = (tile: DurationTileInput) =>
  DURATION_BUCKETS.indexOf(tile.bucket);

/**
 * Duration: the API's tiles in a fixed order, dressed with their own
 * preview shows, without the ones whose list is too short to open; each
 * line is its count where the API's is exact, else its hand-written line
 * (the range is the ruler's)
 */
export const buildDurationTiles = (
  tiles: ReadonlyArray<DurationTileInput>,
  entries: Readonly<Record<DurationBucket, DurationTileEntry>> = DURATION_TILES,
): ReadonlyArray<DurationLensTile> =>
  [...tiles]
    // a tile whose list is under three shows is not offered: its landing
    // would hold one or two (the others take its place)
    .filter((tile) => hasEnoughPosters(tile.listed))
    .sort((a, b) => bucketOrder(a) - bucketOrder(b))
    .map((tile) => {
      const entry = entries[tile.bucket];
      const backdrop = tile.preview.find((show) => show.backdrop)?.backdrop;
      const posters = deckShows(tile.preview).map((show) => show.poster);
      // A tile whose preview has no art (or a deck under three posters)
      // draws the calm icon, never a blank box or a lopsided fan
      const look: LensTileView['look'] =
        entry.dress === 'backdrop'
          ? backdrop
            ? {
                image: backdrop,
                kind: 'backdrop',
                position: entry.position ?? 'center',
              }
            : { kind: 'calm' }
          : posters.length > 0
            ? { kind: 'deck', posters }
            : { kind: 'calm' };
      return {
        bucket: tile.bucket,
        href: durationPath(tile.bucket),
        line: tile.exact ? countLine(tile.count, entry.noun) : entry.line,
        lineGlyph: entry.glyph ?? 'layers',
        look,
        name: entry.name,
      };
    });
