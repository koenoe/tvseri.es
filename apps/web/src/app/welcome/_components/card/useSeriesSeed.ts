'use client';

import { useCallback, useEffect, useState } from 'react';

import { ensureSeries } from '@/lib/marking/ensureSeries';
import {
  useMarkingStore,
  useMarkingStoreApi,
} from '@/lib/marking/MarkingProvider';

type Failure = Readonly<{ attempt: number; seriesId: number }>;

/**
 * The focus card's one seed of its series (`ensureSeries`), read as the card
 * opens so the answers and the episode picker have the viewer's marks: the
 * series' view once seeded, whether the read failed (for this series and
 * this attempt), and a retry.
 */
export default function useSeriesSeed(seriesId: number | null) {
  const store = useMarkingStoreApi();
  const view = useMarkingStore((state) =>
    seriesId === null ? undefined : state.series[seriesId]?.view,
  );
  const [attempt, setAttempt] = useState(0);
  const [failure, setFailure] = useState<Failure | null>(null);

  useEffect(() => {
    if (seriesId === null || view) {
      return;
    }
    let live = true;
    void ensureSeries(store, seriesId).then((seeded) => {
      if (live && !seeded) {
        setFailure({ attempt, seriesId });
      }
    });
    return () => {
      live = false;
    };
  }, [attempt, seriesId, store, view]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);
  const failed =
    !view && failure?.seriesId === seriesId && failure.attempt === attempt;
  return { failed, retry, view };
}
