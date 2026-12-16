import 'server-only';

import { cacheTag } from 'next/cache';

import { tags } from '@/lib/cache/tags';
import {
  cacheLifeFor,
  isUnavailable,
  type Unavailable,
} from '@/lib/cache/unavailable';
import type { SecondRow } from '@/lib/discover/country/madeFor';

import {
  type DiscoverShows,
  discoverQueryString,
  getDiscoverShows,
} from '../data/discover';
import {
  bestRated,
  discoverRowSource,
  discoverTabsSource,
  whereToStartSource,
} from '../data/rowSources';
import type { RowLoader } from '../landing/planRow';
import { toRowShow } from '../landing/types';
import { COUNTRY_NEW_YEARS } from './countryCopy';

/** "Best from": rated by TMDB voters, 50 votes or more */
const BEST_VOTES = 50;

/**
 * The window starts on the first of the month, so the query (and its cache key)
 * changes once a month, not every day. Cached `medium`.
 */
async function getNewFrom(code: string): Promise<DiscoverShows | Unavailable> {
  'use cache';
  cacheTag(tags.countryNew(code));

  const today = new Date();
  const from = new Date(
    Date.UTC(
      today.getUTCFullYear() - COUNTRY_NEW_YEARS,
      today.getUTCMonth(),
      1,
    ),
  );
  const found = await getDiscoverShows(
    discoverQueryString({
      'first_air_date.gte': from.toISOString().slice(0, 10),
      with_origin_country: code,
    }),
  );
  cacheLifeFor('medium', found);
  return found;
}

/**
 * One loader per row of `/country/{code}`, top to bottom, so no row repeats a
 * show above it (`planRow`).
 */
export function countryRowLoaders(
  code: string,
  second: SecondRow,
): ReadonlyArray<RowLoader> {
  const country = { with_origin_country: code };
  return [
    () => whereToStartSource('country', code),
    () =>
      second.kind === 'best'
        ? discoverRowSource(
            discoverQueryString({ ...country, ...bestRated(BEST_VOTES) }),
          )
        : discoverTabsSource(
            'country-made-for',
            second.tabs.map((tab) => ({
              key: tab.key,
              query: discoverQueryString({
                ...country,
                with_networks: String(tab.networkId),
              }),
            })),
          ),
    async () => {
      const found = await getNewFrom(code);
      return isUnavailable(found)
        ? found
        : { kind: 'shows', shows: found.items.map(toRowShow) };
    },
  ];
}
