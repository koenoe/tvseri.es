'use client';

import { useEffect } from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';

import { type HomeSlot, persistHomeHint } from './persistHomeHint';

/**
 * Writes one of Home's hints once its section has resolved (a browser
 * store, so an effect): This week for you's (`weekEmpty`) or what Continue
 * watching's slot drew (`slot`). Renders nothing.
 */
export default function HomeHint(
  props: Readonly<{ slot: HomeSlot } | { weekEmpty: boolean }>,
) {
  const slot = 'slot' in props ? props.slot : null;
  const weekEmpty = 'weekEmpty' in props ? props.weekEmpty : null;
  useEffect(() => {
    const username = readDisplayUsername(document.cookie);
    if (slot !== null) {
      persistHomeHint(username, { slot });
    } else if (weekEmpty !== null) {
      persistHomeHint(username, { weekEmpty });
    }
  }, [slot, weekEmpty]);
  return null;
}
