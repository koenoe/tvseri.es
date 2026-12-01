import 'server-only';

import { cacheLife } from 'next/cache';

import { EXTENSION_STORE_URL } from './extension';
import { storeVersionOf } from './storeVersion';

/**
 * The version people can install now: the Store's, not main's manifest. A
 * merged bump stays in review for hours or days, and /extension must not
 * name an update the Store doesn't serve yet. Read from the public listing
 * (the API needs the publisher's credentials), once a day; unread, it's
 * null and no update is named, and the next visit 30 s on tries again.
 */
export async function getPublishedVersion(): Promise<string | null> {
  'use cache';
  try {
    const answer = await fetch(`${EXTENSION_STORE_URL}?hl=en`, {
      signal: AbortSignal.timeout(5000),
    });
    const version = answer.ok ? storeVersionOf(await answer.text()) : null;
    if (version) {
      cacheLife('short');
    } else {
      cacheLife('unavailable');
    }
    return version;
  } catch {
    cacheLife('unavailable');
    return null;
  }
}
