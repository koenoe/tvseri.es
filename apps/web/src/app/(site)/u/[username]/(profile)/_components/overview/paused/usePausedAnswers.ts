'use client';

import { BULK_LIBRARY_MAX } from '@tvseri.es/schemas';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { showToast } from '@/components/ui/toast/showToast';
import { updateSeriesPrefs } from '@/lib/marking/actions';
import { ERROR_MESSAGE } from '@/lib/marking/copy';
import useBulk from '@/lib/marking/useBulk';

import { keepPaused } from '../../../_lib/marking/setPaused';

const without = (
  set: ReadonlySet<number>,
  ids: ReadonlyArray<number>,
): ReadonlySet<number> => {
  const next = new Set(set);
  for (const id of ids) {
    next.delete(id);
  }
  return next;
};

/**
 * The lane's answers: a Keep leaves without waiting for the API (its row
 * folds out), goes through the marking core's `updateSeriesPrefs`, and
 * comes back with the shared error toast if the API refuses. Stop all is
 * the Library's bulk stop (one server action, the toast with one Undo; at
 * most `BULK_LIBRARY_MAX` shows a press, the rest stay for the next): every
 * lane drops the shows at once (the store's `stopped`), and the page
 * refreshes so the next load agrees.
 */
export default function usePausedAnswers() {
  const [answered, setAnswered] = useState<ReadonlySet<number>>(new Set());
  const [, startTransition] = useTransition();
  const router = useRouter();
  const bulk = useBulk();

  const keep = (ids: ReadonlyArray<number>) => {
    setAnswered((previous) => new Set([...previous, ...ids]));
    startTransition(async () => {
      const result = await keepPaused(ids, updateSeriesPrefs);
      const taken = new Set(result.done);
      if (result.ok) {
        return;
      }
      setAnswered((previous) =>
        without(
          previous,
          ids.filter((id) => !taken.has(id)),
        ),
      );
      showToast({ title: ERROR_MESSAGE, tone: 'error' });
    });
  };

  /** Stops up to `BULK_LIBRARY_MAX` of the shows; the ones it took */
  const stopAll = (all: ReadonlyArray<number>): ReadonlyArray<number> => {
    const ids = all.slice(0, BULK_LIBRARY_MAX);
    setAnswered((previous) => new Set([...previous, ...ids]));
    // Undo brings the shows back into the lane, and the page reads them again
    const onUndone = () => {
      setAnswered((previous) => without(previous, ids));
      router.refresh();
    };
    startTransition(async () => {
      const { done, failed } = await bulk(
        'stop',
        ids.map((id) => ({ id })),
        { onUndone },
      );
      if (failed.length > 0) {
        setAnswered((previous) => without(previous, failed));
      }
      if (done.length > 0) {
        router.refresh();
      }
    });
    return ids;
  };

  return { answered, keep, stopAll } as const;
}
