'use client';

import { useEffect } from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';
import { persistPlexHint } from '@/lib/connections/plexHint';
import type { PlexState } from '@/lib/connections/plexState';

/**
 * The next hard load's placeholder takes the shape drawn now (Plex's row,
 * or its pass); it's a browser store, so an effect writes it
 */
export default function usePlexHint(look: PlexState) {
  useEffect(() => {
    persistPlexHint(readDisplayUsername(document.cookie), look);
  }, [look]);
}
