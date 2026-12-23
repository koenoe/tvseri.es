'use client';

import { useEffect } from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';

import { persistLanesHint } from './persistLanesHint';

/**
 * Keeps how `profile`'s blocks stood once they have loaded (a browser store,
 * so an effect): `rules` (`laneGhostRules`) fit the next placeholder to them.
 * Renders nothing.
 */
export default function LanesHint({
  profile,
  rules,
}: Readonly<{ profile: string; rules: string }>) {
  useEffect(() => {
    persistLanesHint(readDisplayUsername(document.cookie), profile, rules);
  }, [profile, rules]);
  return null;
}
