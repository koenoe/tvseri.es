/**
 * The show hero's e2e fixtures (loaded before `show.ts`, so these literal
 * paths win for their ids only): `1396` recommends The Bear, a real link
 * into the show page for the soft-navigation `instant()` test.
 */
import type { TvSeries } from '@tvseri.es/schemas';

import type { StubRoute } from '../types.ts';
import { findShow, SHOW_IDS, toSeries } from './show/catalog.ts';

const bear = () => {
  const show = findShow(SHOW_IDS.bear);
  if (!show) {
    throw new Error('stub: The Bear is missing');
  }
  return show;
};

export const routes: readonly StubRoute[] = [
  {
    handle: () => ({
      body: [
        toSeries(bear(), { includeImages: false, preferred: undefined }),
      ] satisfies TvSeries[],
    }),
    path: '/series/1396/recommendations',
  },
];
