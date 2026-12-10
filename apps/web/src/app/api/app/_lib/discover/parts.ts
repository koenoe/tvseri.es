import { UNAVAILABLE, type Unavailable } from '@/lib/cache/unavailable';
import {
  DEFAULT_LOGO_RATIO,
  type NetworkDetails,
} from '@/lib/discover/data/network';
import type { HubTileView, TileWordmark } from '@/lib/discover/hubTileModel';

import { focusOf, landingTarget } from './targets';
import type { AppDiscoverShow, AppDiscoverTile, AppWordmark } from './types';

/** What every Discover answer draws of a series: poster, title, first air year */
type ShowLike = Readonly<{
  id: number;
  poster: string | null;
  title: string;
  /** absent where the web's own list carries none (a landing's poster row) */
  year?: number | null;
}>;

export const appShow = (show: ShowLike): AppDiscoverShow => ({
  id: show.id,
  poster: show.poster ?? '',
  title: show.title,
  year: show.year == null ? '' : String(show.year),
});

const appWordmark = (wordmark: TileWordmark): AppWordmark => ({
  ratio: wordmark.ratio,
  silhouette: wordmark.silhouette,
  src: wordmark.src,
});

/** A network's logo as its wordmark (`NetworkLogo`); null without one */
export const networkWordmark = (
  details: NetworkDetails | null,
): AppWordmark | null =>
  details?.logo
    ? {
        ratio: details.logoRatio ?? DEFAULT_LOGO_RATIO,
        silhouette: details.logoSilhouette,
        src: details.logo,
      }
    : null;

const CENTRE = { x: 0.5, y: 0.5 } as const;

/** A hub tile (`HubTileView`) as the app draws it */
export function appTile(tile: HubTileView): AppDiscoverTile {
  const { look } = tile;
  return {
    focus: look.kind === 'backdrop' ? focusOf(look.position) : CENTRE,
    image: look.kind === 'backdrop' ? (look.image ?? '') : '',
    line: tile.line,
    // a count of series is the season stack (`layers`), One weekend its clock
    lineIcon: tile.lineGlyph === 'clock' ? 'clock' : 'season',
    look: look.kind,
    name: tile.name,
    posters:
      look.kind === 'deck' ? look.posters.map((poster) => poster ?? '') : [],
    target: landingTarget(tile.href),
    wordmark: tile.wordmark ? appWordmark(tile.wordmark) : null,
  };
}

/**
 * Every hub tile carries a line (its count, or words of its own), so one
 * without is a count whose read failed: the loaders leave it out and keep
 * the tile (`orNull`), and the answer only lives the outage life
 */
export const missesACount = (tiles: ReadonlyArray<HubTileView>): boolean =>
  tiles.some((tile) => tile.line === '');

/**
 * A read as the web's section boundary takes it (`GuardedSection`): one
 * that throws fails that section alone, like one that is `Unavailable`
 */
export const settled = <T>(read: Promise<T>): Promise<T | Unavailable> =>
  read.catch(() => UNAVAILABLE);
