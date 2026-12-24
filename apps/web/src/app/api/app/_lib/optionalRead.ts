import 'server-only';

import { isUpstreamFailure, refusesViewer } from '@/lib/api/client';

/**
 * A part the answer can do without: null when its read fails, so the rest
 * still draws. A refused session is thrown, for the door to sign out. An
 * outage is `apiFetch`'s to log; anything else is a bug, logged here.
 */
export function optionalRead<T>(read: Promise<T>): Promise<T | null> {
  return read.catch((error: unknown) => {
    if (refusesViewer(error)) {
      throw error;
    }
    if (!isUpstreamFailure(error)) {
      console.error('[app] optional read failed', error);
    }
    return null;
  });
}
