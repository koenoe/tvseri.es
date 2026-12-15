'use client';

import { useEffect } from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';

import { persistUpNextHint } from './persistUpNextHint';

/**
 * Writes the up-next hint once the block has loaded (a browser store, so an
 * effect): whether it drew the empty line on `profile`. Renders nothing.
 */
export default function UpNextHint({
  empty,
  profile,
}: Readonly<{ empty: boolean; profile: string }>) {
  useEffect(() => {
    persistUpNextHint(readDisplayUsername(document.cookie), profile, empty);
  }, [empty, profile]);
  return null;
}
