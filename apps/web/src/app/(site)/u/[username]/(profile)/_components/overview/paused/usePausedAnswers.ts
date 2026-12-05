'use client';

import { BULK_LIBRARY_MAX } from '@tvseri.es/schemas';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import useBulk from '@/lib/marking/useBulk';
import useMarking from '@/lib/marking/useMarking';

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
 * The lane's answers: a Snooze leaves without waiting for the API (its row
 * folds out) and goes through the marking core's `snooze`, whose toast says
 * when the series is back and offers Undo, which brings the row back at once (the refresh waits for the write, and a
 * refused write sends the row away again); a
 * refusal brings it back with the core's error toast. Once the API took it,
 * the page refreshes, as every "watch this now" lane leaves a snoozed
 * series out (`isSnoozed`). Stop all is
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
  const marking = useMarking();

  const snooze = (seriesId: number, title: string) => {
    setAnswered((previous) => new Set([...previous, seriesId]));
    const comeBack = () =>
      setAnswered((previous) => without(previous, [seriesId]));
    const options = {
      // Undo brings the row back at once; a refused write sends it away again
      onUndo: comeBack,
      onUndoFailed: () =>
        setAnswered((previous) => new Set([...previous, seriesId])),
      onUndone: () => router.refresh(),
    };
    startTransition(async () => {
      if (await marking.snooze(seriesId, title, options)) {
        router.refresh();
      } else {
        comeBack();
      }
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

  return { answered, snooze, stopAll } as const;
}
