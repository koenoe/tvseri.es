import { readAs } from '@/lib/api/readAs';

import { SeriesSeedSchema } from './schemas';
import type { MarkingStoreApi } from './store';

const pendingSeeds = new WeakMap<
  MarkingStoreApi,
  Map<number, Promise<boolean>>
>();

/**
 * Seeds a show the page didn't (cached tiles, the Remote on a tile): one
 * `GET /api/me/series/:id` per show at a time, shared by every caller in
 * the tab, so a hover warm-up and a Remote opening on the same show never
 * both fetch it. Resolves true once the store has the show, false when it
 * couldn't be read (signed out, a failed read, an answer that is no seed).
 * Callers check sign-in.
 * `force` reads it again although the store has it: a seed the server
 * marked unavailable.
 */
export function ensureSeries(
  store: MarkingStoreApi,
  seriesId: number,
  { force = false }: Readonly<{ force?: boolean }> = {},
): Promise<boolean> {
  if (!force && store.getState().series[seriesId]) {
    return Promise.resolve(true);
  }
  const pending =
    pendingSeeds.get(store) ?? new Map<number, Promise<boolean>>();
  pendingSeeds.set(store, pending);
  const existing = pending.get(seriesId);
  if (existing) {
    return existing;
  }
  const request = readAs(
    fetch(`/api/me/series/${seriesId}`, { credentials: 'same-origin' }),
    SeriesSeedSchema,
  )
    .then((seed) => {
      if (!seed) {
        return false;
      }
      store.getState().seed(seed, JSON.stringify(seed));
      return true;
    })
    .catch(() => false)
    .finally(() => pending.delete(seriesId));
  pending.set(seriesId, request);
  return request;
}
