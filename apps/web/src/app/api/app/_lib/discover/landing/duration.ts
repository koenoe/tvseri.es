import 'server-only';

import { type DurationBucket, EXACT_COUNT_BUCKETS } from '@tvseri.es/schemas';

import { DEFAULT_PAGE_COLOR } from '@/components/background/pageColor';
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

import { AppNotFound } from '../../appRoute';
import { gridSection, landingHero, metaItems } from '../landingParts';
import { appShow, settled } from '../parts';
import type { LandingParts } from './types';

/**
 * The count only where TMDB counts it exactly (`DurationCount`): the others
 * are estimates, never printed. Unavailable when the tiles can't be read.
 */
async function exactCount(bucket: DurationBucket) {
  if (!EXACT_COUNT_BUCKETS.has(bucket)) {
    return null;
  }
  const tiles = await settled(getDurationTiles());
  if (isUnavailable(tiles)) {
    return tiles;
  }
  const tile = tiles.find((item) => item.bucket === bucket);
  return tile ? durationCount(bucket, tile.count) : null;
}

/**
 * `/duration/{slug}` (`DurationLanding`): the length, its range and count,
 * its line and the first page of its series. The web reads on as the reader
 * scrolls; the contract carries one list, so the app shows the first page.
 */
export async function durationLanding(slug: string): Promise<LandingParts> {
  const entry = durationEntryOf(slug);
  if (!entry) {
    throw new AppNotFound();
  }
  const bucket = slug as DurationBucket;
  const [count, page] = await Promise.all([
    exactCount(bucket),
    settled(getDurationPage(bucket)),
  ]);
  return {
    degraded: isUnavailable(count) || isUnavailable(page),
    end: durationEnd(entry.name),
    // a length has no colour of its own: the site's
    ground: DEFAULT_PAGE_COLOR,
    hero: landingHero('duration', {
      line: entry.about,
      meta: metaItems(
        ['clock', durationRange(entry)],
        ['season', isUnavailable(count) ? null : count],
      ),
      title: entry.name,
    }),
    sections: [
      gridSection(isUnavailable(page) ? page : page.items.map(appShow), {
        id: 'duration-list',
        title: DURATION_LIST_TITLE,
      }),
    ],
  };
}
