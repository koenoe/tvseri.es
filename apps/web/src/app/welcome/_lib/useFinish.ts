'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';
import { showToast } from '@/components/ui/toast/showToast';
import { SAVE_FAILED } from '@/lib/actions/saveFailed';
import { dismissWelcome } from '@/lib/welcome/actions';
import { persistSetupHint } from '@/lib/welcome/setupHint';

/**
 * The ways out of the welcome to `next`: Set up later and Done leave as
 * things stand (the server's Finish setting up is already in the hint);
 * Skip & finish first closes setup for good, and stays put if that fails.
 */
export default function useFinish(next: string) {
  const router = useRouter();
  const [dismissing, setDismissing] = useState(false);

  const leave = useCallback(() => router.push(next), [next, router]);

  const dismiss = useCallback(() => {
    setDismissing(true);
    void dismissWelcome()
      .catch(() => null)
      .then((result) => {
        if (!result?.ok) {
          setDismissing(false);
          showToast({ title: SAVE_FAILED, tone: 'error' });
          return;
        }
        // The server closed it: Home's first frame holds no card
        persistSetupHint(readDisplayUsername(document.cookie), null);
        router.push(next);
      });
  }, [next, router]);

  return { dismiss, dismissing, leave };
}
