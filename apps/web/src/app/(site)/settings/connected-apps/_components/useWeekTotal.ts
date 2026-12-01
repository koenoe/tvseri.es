'use client';

import { useMemo } from 'react';
import { useLocalDay } from '@/lib/viewer/useLocalDay';
import { weekTotal } from '../_lib/scrobbleWeek';

/**
 * This week's episodes, counted as the open row's bars count them: in the
 * viewer's own days, so null on the server and until hydration.
 */
export default function useWeekTotal(
  marks: ReadonlyArray<number>,
): number | null {
  const today = useLocalDay();
  return useMemo(
    () =>
      today === null
        ? null
        : weekTotal(
            marks.map((watchedAt) => ({ watchedAt })),
            today,
          ),
    [marks, today],
  );
}
