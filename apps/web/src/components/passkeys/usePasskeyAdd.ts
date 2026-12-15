'use client';

import type { Passkeys } from '@tvseri.es/schemas';
import { useCallback, useState, useTransition } from 'react';

import type { PasskeyError } from '@/lib/account/passkeys';

import { addPasskey } from './addPasskey';

/**
 * Add a passkey, for Settings and the offer after sign-up: `error` is why
 * the last add failed (null while there is none; a cancel says nothing),
 * for `PasskeyAddLine`; `onAdded` gets the new list and says so its own way
 */
export function usePasskeyAdd(onAdded: (list: Passkeys) => void) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<PasskeyError | null>(null);
  const add = useCallback(() => {
    setError(null);
    startTransition(async () => {
      const outcome = await addPasskey();
      if (outcome.kind === 'added') {
        onAdded(outcome.list);
      } else if (outcome.kind === 'refused') {
        setError(outcome.error);
      }
    });
  }, [onAdded]);
  return { add, error, pending };
}
