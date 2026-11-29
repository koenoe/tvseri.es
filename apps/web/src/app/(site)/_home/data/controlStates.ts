import 'server-only';

import { cache } from 'react';

import { isUnavailable } from '@/lib/cache/unavailable';
import type { ControlStatesRead } from '@/lib/marking/controlState';
import { loadSeriesStates } from '@/lib/marking/server/seriesStates';

import { homeSources } from './home';

/**
 * Home's one read of the viewer's states, for every series with a marking
 * control on the page: the Premieres tickets and the Pick deck's cards.
 * It asks for the whole of both cached lists, not the rows as planned for
 * this viewer (`rows.ts`), so it starts at once instead of after their
 * library and personal reads; whatever the deal or the claims keep is in
 * it. Versus and Connected by only show series in none of the viewer's
 * lists; Binge asks for nothing. Each section starts it and hands the
 * promise to its controls; `cache` makes it one read per request.
 */
export const getHomeControlStates = cache(
  async (day: string): ControlStatesRead => {
    const { pick, premieres } = homeSources(day);
    const [cards, tickets] = await Promise.all([pick, premieres]);
    const pickIds = isUnavailable(cards) ? [] : cards.map((card) => card.id);
    const premiereIds = isUnavailable(tickets)
      ? []
      : tickets.map((premiere) => premiere.series.id);
    return loadSeriesStates([...premiereIds, ...pickIds]);
  },
);
