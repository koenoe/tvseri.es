import { CIRCLE_SNAPSHOT_TTL } from '@tvseri.es/constants';

import { CIRCLE_HINT_KEY, CIRCLE_HINT_VERSION } from '@/lib/viewer/htmlHints';

/**
 * Your circle's pre-paint hint: the shows the people this browser's viewer
 * follows have (`/api/me/circle-ids`, the API's circle snapshot), so the
 * show page can reserve Your circle's line before the first paint and
 * nothing moves when it streams in. `{ v, u, t, ids }`: the version, the
 * display username it belongs to, when it was fetched (epoch ms) and the
 * ids; the pre-paint script reads it (`applyHtmlHints`, `data-show-circle`)
 * and drops it signed out. Cosmetic only: the page's own read decides what is shown, and
 * corrects the hint for that show when they disagree. Every storage access
 * can throw (private mode, blocked storage): then there is no hint.
 */

/** As old as the API's snapshot: past it, the ids are fetched again */
const MAX_AGE_MS = CIRCLE_SNAPSHOT_TTL * 1000;

type Storage = Pick<globalThis.Storage, 'getItem' | 'removeItem' | 'setItem'>;

type CircleHint = Readonly<{ ids: ReadonlyArray<number>; t: number }>;

/** The browser's `localStorage`, or null where even reaching it throws */
export function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const write = (
  storage: Storage,
  username: string,
  { ids, t }: CircleHint,
): void => {
  storage.setItem(
    CIRCLE_HINT_KEY,
    JSON.stringify({ ids, t, u: username, v: CIRCLE_HINT_VERSION }),
  );
};

/** This viewer's stored hint, or null (none, another viewer's, unreadable) */
export function readCircleHint(
  storage: Storage | null,
  username: string,
): CircleHint | null {
  try {
    const raw = storage?.getItem(CIRCLE_HINT_KEY);
    const hint: unknown = raw ? JSON.parse(raw) : null;
    if (
      typeof hint === 'object' &&
      hint !== null &&
      'v' in hint &&
      hint.v === CIRCLE_HINT_VERSION &&
      'u' in hint &&
      hint.u === username &&
      't' in hint &&
      typeof hint.t === 'number' &&
      'ids' in hint &&
      Array.isArray(hint.ids)
    ) {
      return { ids: hint.ids, t: hint.t };
    }
  } catch {
    // no storage, or a broken entry: no hint
  }
  return null;
}

/**
 * Fetches the ids again when the stored hint is missing, another viewer's
 * or as old as the API's snapshot; a younger one is kept. A failed fetch
 * keeps whatever was stored.
 */
export async function refreshCircleHint({
  fetchIds,
  force = false,
  now,
  storage,
  username,
}: Readonly<{
  fetchIds: () => Promise<ReadonlyArray<number>>;
  /** Fetch even a young hint */
  force?: boolean;
  now: number;
  storage: Storage | null;
  username: string;
}>): Promise<void> {
  const stored = readCircleHint(storage, username);
  if (!storage || (!force && stored && now - stored.t < MAX_AGE_MS)) {
    return;
  }
  try {
    write(storage, username, { ids: await fetchIds(), t: now });
  } catch {
    // offline, signed out meanwhile or no storage: the old hint stays
  }
}

/**
 * The page's read for one show disagreed with the hint: the show goes in
 * (`has`) or out, so the next visit reserves the right space. The hint
 * keeps its age: the rest of it is as current as it was.
 */
export function correctCircleHint(
  storage: Storage | null,
  username: string,
  seriesId: number,
  has: boolean,
): void {
  const stored = readCircleHint(storage, username);
  if (!storage || !stored || stored.ids.includes(seriesId) === has) {
    return;
  }
  const ids = has
    ? [...stored.ids, seriesId]
    : stored.ids.filter((id) => id !== seriesId);
  try {
    write(storage, username, { ids, t: stored.t });
  } catch {
    // no storage: no hint
  }
}

/** After a follow or unfollow: the next show page fetches the new circle */
export function forgetCircleHint(storage: Storage | null): void {
  try {
    storage?.removeItem(CIRCLE_HINT_KEY);
  } catch {
    // no storage: no hint
  }
}

/**
 * What the show page does once its own read is in: refresh a stale hint,
 * then make this show right in it (`has`: the viewer's circle has it).
 * `null`: the read was unavailable (no snapshot yet, which this fetch
 * builds, or a failure): the hint is fetched whatever its age and nothing
 * is corrected on a read that said nothing.
 */
export async function syncCircleHint({
  has,
  seriesId,
  ...refresh
}: Readonly<{
  fetchIds: () => Promise<ReadonlyArray<number>>;
  has: boolean | null;
  now: number;
  seriesId: number;
  storage: Storage | null;
  username: string;
}>): Promise<void> {
  await refreshCircleHint({ ...refresh, force: has === null });
  if (has !== null) {
    correctCircleHint(refresh.storage, refresh.username, seriesId, has);
  }
}
