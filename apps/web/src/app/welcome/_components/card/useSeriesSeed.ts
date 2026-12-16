'use client';

import { useCallback, useEffect, useState } from 'react';

import { ensureSeries } from '@/lib/marking/ensureSeries';
import {
  useMarkingStore,
  useMarkingStoreApi,
} from '@/lib/marking/MarkingProvider';

type Failure = Readonly<{ attempt: number; seriesId: number }>;

/**
 * The focus card's one seed of its series (`ensureSeries`), read each time
 * the card opens so the answers and the episode picker have the viewer's
 * marks: the series' view once seeded, whether this attempt failed, and a
 * retry. Every opening is a new attempt, so a failure never outlives it.
 */
export default function useSeriesSeed(seriesId: number | null, open: boolean) {
  const store = useMarkingStoreApi();
  const view = useMarkingStore((state) =>
    seriesId === null ? undefined : state.series[seriesId]?.view,
  );
  const [attempt, setAttempt] = useState(0);
  const [failure, setFailure] = useState<Failure | null>(null);
  // An opening starts a new attempt (state adjusted while rendering)
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setAttempt((count) => count + 1);
    }
  }

  const seedId = open ? seriesId : null;
  useEffect(() => {
    if (seedId === null || view) {
      return;
    }
    let live = true;
    void ensureSeries(store, seedId).then((seeded) => {
      if (live && !seeded) {
        setFailure({ attempt, seriesId: seedId });
      }
    });
    return () => {
      live = false;
    };
  }, [attempt, seedId, store, view]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  const failed =
    !view && failure?.seriesId === seriesId && failure.attempt === attempt;
  return { failed, retry, view };
}
