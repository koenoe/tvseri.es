'use client';

import { useEffect } from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';
import {
  type SetupHint as Hint,
  persistSetupHint,
} from '@/lib/welcome/setupHint';

/**
 * Keeps this browser's Finish setting up hint as the server drew it here
 * (open, or null: closed), so the next first paint holds the card's place
 * or none (`persistSetupHint`; a browser store, so an effect). Renders
 * nothing.
 */
export default function SetupHint({ setup }: Readonly<{ setup: Hint | null }>) {
  const count = setup?.count ?? null;
  const next = setup?.next ?? null;
  useEffect(() => {
    const username = readDisplayUsername(document.cookie);
    persistSetupHint(username, count && next ? { count, next } : null);
  }, [count, next]);
  return null;
}
