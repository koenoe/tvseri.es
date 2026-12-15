'use client';

import type { WatchProvider } from '@tvseri.es/schemas';
import { useCallback, useState } from 'react';

import { restOf } from '@/lib/watchProviders/popular';
import { useViewportFit } from '../../../_lib/useViewportFit';
import { SERVICE_MAX_SLOTS, serviceRestingCount } from '../../viewportFit';

/** Picked first, in the region's order: only when the picker opens */
const pickedFirst = (
  providers: ReadonlyArray<WatchProvider>,
  picked: ReadonlySet<number>,
) => [
  ...providers.filter((provider) => picked.has(provider.id)),
  ...providers.filter((provider) => !picked.has(provider.id)),
];

/**
 * The welcome's Popular card: the order holds while picking, so nothing moves;
 * the picked ones lead only when a region's services arrive (the step's
 * open included), and the filter empties then. At rest it shows the rows
 * its viewport fits, the picked ones always.
 */
export function useServicesPicker(
  providers: ReadonlyArray<WatchProvider>,
  picked: ReadonlySet<number>,
) {
  const [order, setOrder] = useState(() => ({
    list: pickedFirst(providers, picked),
    providers,
  }));
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  if (order.providers !== providers) {
    setOrder({ list: pickedFirst(providers, picked), providers });
    setQuery('');
  }
  const fits = useViewportFit(serviceRestingCount);
  const toggleAll = useCallback(() => setShowAll((value) => !value), []);
  const rest = restOf({
    cap: Math.max(SERVICE_MAX_SLOTS, picked.size),
    providers: order.list,
    query,
    resting: Math.max(fits, picked.size),
    // picks stay in place, pressed
    selected: [],
    showAll,
  });
  return { query, rest, setQuery, showAll, toggleAll };
}
