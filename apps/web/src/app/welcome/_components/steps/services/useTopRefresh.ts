'use client';

import { type AppWelcomeTop, AppWelcomeTopSchema } from '@tvseri.es/schemas';
import { useEffect, useRef } from 'react';
import * as v from 'valibot';

import { readAs } from '@/lib/api/readAs';

import { useTiles } from '../../../_lib/TilesContext';

const NullableTopSchema = v.nullable(AppWelcomeTopSchema);

/**
 * Once a services or region change has saved (`committedKey`), the cached
 * suggestions go and today's top series is read again for the ground. On
 * the saved values, never the optimistic ones, so `/top` never races ahead
 * of the Server Actions' writes.
 */
export function useTopRefresh(
  committedKey: string,
  onTop: (top: AppWelcomeTop | null) => void,
) {
  const { resetCaches } = useTiles();
  const initialKey = useRef(committedKey);

  useEffect(() => {
    if (committedKey === initialKey.current) {
      return;
    }
    initialKey.current = committedKey;
    resetCaches();
    const controller = new AbortController();
    void readAs(
      fetch('/api/me/welcome/top', {
        credentials: 'same-origin',
        signal: controller.signal,
      }),
      NullableTopSchema,
    ).then((fresh) => {
      if (!controller.signal.aborted && fresh !== null) {
        onTop(fresh);
      }
    });
    return () => controller.abort();
  }, [committedKey, onTop, resetCaches]);
}
