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
  // the hint's fields one by one, so the effect runs when one changes
  const slot = 'slot' in props ? props.slot : null;
  const syncNote = 'syncNote' in props ? props.syncNote : undefined;
  const laneRows = 'laneRows' in props ? props.laneRows : undefined;
  const passkeyOffer = 'passkeyOffer' in props ? props.passkeyOffer : null;
  const weekCount = 'weekCount' in props ? props.weekCount : null;
  useEffect(() => {
    const username = readDisplayUsername(document.cookie);
    if (slot === 'get-started') {
      persistHomeHint(username, { passkeyOffer: Boolean(passkeyOffer), slot });
    } else if (slot !== null) {
      persistHomeHint(username, { laneRows, slot, syncNote });
    } else if (weekCount !== null) {
      persistHomeHint(username, { weekCount });
    }
  }, [laneRows, passkeyOffer, slot, syncNote, weekCount]);
  return null;
}
