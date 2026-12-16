import { andList } from '@/lib/format/list';

import { fill, WELCOME_COPY } from './copy';

/** What a region switch left out of the picked services; null: nothing */
export function droppedNote(
  names: ReadonlyArray<string>,
  country: string,
): string | null {
  if (names.length === 0) {
    return null;
  }
  const { many, one } = WELCOME_COPY.region.dropped;
  return fill(names.length > 1 ? many : one, {
    country,
    services: andList(names),
  });
}

/** The username step's profile preview: "1 Watching · 2 caught up" */
export function pickedLine(
  counts: Readonly<{ caughtUp: number; watching: number; watchlist: number }>,
): string {
  const words = WELCOME_COPY.username.picked;
  return (['watching', 'caughtUp', 'watchlist'] as const)
    .filter((kind) => counts[kind] > 0)
    .map((kind) => fill(words[kind], { n: counts[kind] }))
    .join(' · ');
}

/** Under the episode chips: the first episode not out, and its day if known */
export function unairedNote(episode: number, date: string | null): string {
  const { notOut, outOn } = WELCOME_COPY.watching.upTo;
  return date
    ? fill(outOn, { date, n: episode })
    : fill(notOut, { n: episode });
}
