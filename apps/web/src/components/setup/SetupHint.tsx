'use client';

import { useEffect } from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';
import {
  type SetupHint as Hint,
  persistSetupHint,
} from '@/lib/welcome/setupHint';

/**
 * Keeps this browser's Finish setting up hint as the server drew it here
 * (open, or null: closed), for the next first paint and the account menu
 * (`persistSetupHint`; a browser store, so an effect). Renders nothing.
 */
export default function SetupHint({ setup }: Readonly<{ setup: Hint | null }>) {
  const count = setup?.count ?? null;
  const next = setup?.next ?? null;
  const title = setup?.title ?? null;
  useEffect(() => {
    const username = readDisplayUsername(document.cookie);
    persistSetupHint(
      username,
      count && next && title ? { count, next, title } : null,
    );
  }, [count, next, title]);
  return null;
}
