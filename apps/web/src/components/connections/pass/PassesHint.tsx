'use client';

import { useEffect } from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';
import { persistPassesHint } from '@/lib/connections/passesHint';
import type { AppBrand } from '@/lib/connections/services';
import { appInAddress } from './appInAddress';

/**
 * Connected apps' next placeholder is as tall as the stack is now, from the
 * page itself and from the Settings menu's line; it's a browser store, so an
 * effect writes it. With no stack left (its only pass
 * disconnected while open), the address asks for none either.
 */
export default function PassesHint({
  ids,
}: Readonly<{ ids: ReadonlyArray<AppBrand> }>) {
  useEffect(() => {
    persistPassesHint(readDisplayUsername(document.cookie), ids);
    if (ids.length === 0 && appInAddress() !== null) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [ids]);
  return null;
}
