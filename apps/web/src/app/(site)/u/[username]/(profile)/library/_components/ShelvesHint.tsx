'use client';

import type { LibraryCounts } from '@tvseri.es/schemas';
import { useEffect } from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';

import { useShelfCounts } from '../../_lib/shelfCounts';
import { persistShelvesHint } from '../_lib/shelvesHint';

/**
 * Writes your shelves hint as the nav's counts land and move (a browser
 * store, so an effect). Yours only: the hint is for your own first paint.
 * Renders nothing.
 */
export default function ShelvesHint({
  counts,
  username,
}: Readonly<{ counts: LibraryCounts; username: string }>) {
  const live = useShelfCounts(username, counts);
  const snoozed = live?.snoozed ?? 0;
  const stopped = live?.stopped ?? 0;
  useEffect(() => {
    persistShelvesHint(readDisplayUsername(document.cookie), {
      snoozed,
      stopped,
    });
  }, [snoozed, stopped]);
  return null;
}
