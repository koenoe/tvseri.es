'use client';

import { useEffect } from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';

import { persistWeekHint } from './persistWeekHint';

/**
 * Writes This week for you's hint once the row has resolved, empty or not
 * (a browser store, so an effect). Renders nothing.
 */
export default function WeekHint({ empty }: Readonly<{ empty: boolean }>) {
  useEffect(() => {
    persistWeekHint(readDisplayUsername(document.cookie), empty);
  }, [empty]);
  return null;
}
