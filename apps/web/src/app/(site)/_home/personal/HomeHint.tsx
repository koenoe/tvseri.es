'use client';

import { useEffect } from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';

import { type HomeHintValue, persistHomeHint } from './persistHomeHint';

/**
 * Writes one of Home's hints once its section has resolved (a browser
 * store, so an effect): how many tickets This week for you drew
 * (`weekCount`) or what Continue watching's slot drew (`slot`). Renders
 * nothing.
 */
export default function HomeHint(props: HomeHintValue) {
  const slot = 'slot' in props ? props.slot : null;
  const syncNote = 'slot' in props ? props.syncNote : undefined;
  const syncStrip = 'slot' in props ? props.syncStrip : undefined;
  const laneRows = 'slot' in props ? props.laneRows : undefined;
  const weekCount = 'weekCount' in props ? props.weekCount : null;
  useEffect(() => {
    const username = readDisplayUsername(document.cookie);
    if (slot !== null) {
      persistHomeHint(username, { laneRows, slot, syncNote, syncStrip });
    } else if (weekCount !== null) {
      persistHomeHint(username, { weekCount });
    }
  }, [laneRows, slot, syncNote, syncStrip, weekCount]);
  return null;
}
