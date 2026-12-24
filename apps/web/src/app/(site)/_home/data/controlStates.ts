import 'server-only';

import { cache } from 'react';

import { isUnavailable } from '@/lib/cache/unavailable';
import { homeSources } from '@/lib/home/loaders';
import type { ControlStatesRead } from '@/lib/marking/controlState';
import { loadSeriesStates } from '@/lib/marking/server/seriesStates';

/**
 * Home's one read of the viewer's states: the Pick deck's cards. It asks for
 * the whole cached list, not the row as planned for this viewer (`rows.ts`), so
 * it starts at once instead of after their library and personal reads;
 * whatever the deal keeps is in it. The section starts it and hands the promise
 * to its controls; `cache` makes it one read per request (the shared copy's and
 * the viewer's).
 */
export const getHomeControlStates = cache(
  async (day: string): ControlStatesRead => {
    const cards = await homeSources(day).pick;
    return loadSeriesStates(
      isUnavailable(cards) ? [] : cards.map((card) => card.id),
    );
  },
);
