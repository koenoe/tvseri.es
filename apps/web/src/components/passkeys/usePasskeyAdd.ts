'use client';

import type { Passkeys } from '@tvseri.es/schemas';
import { useCallback, useState, useTransition } from 'react';

import { passkeyErrorText } from '@/lib/passkeys/passkeyCopy';

import { addPasskey } from './addPasskey';

/**
 * Add a passkey, for Settings and the offer after sign-up: `error` is the
 * line to show beside the button (null while there is none; a cancel says
 * nothing), `onAdded` gets the new list and says so its own way
 */
export function usePasskeyAdd(onAdded: (list: Passkeys) => void) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const add = useCallback(() => {
    setError(null);
    startTransition(async () => {
      const outcome = await addPasskey();
      if (outcome.kind === 'added') {
        onAdded(outcome.list);
      } else if (outcome.kind === 'refused') {
        setError(passkeyErrorText('add', outcome.error));
      }
    });
  }, [onAdded]);
  return { add, error, pending };
}
