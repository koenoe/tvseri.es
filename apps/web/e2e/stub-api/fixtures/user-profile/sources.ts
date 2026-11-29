import {
  WATCH_SOURCES,
  type WatchedItem,
  type WatchSource,
  type WatchSourceCounts,
} from '@tvseri.es/schemas';

import type { PersonName } from './people.ts';
import { type ShowKey, showOf } from './shows.ts';

/**
 * Where each watch came from (History sources): alex's recent rows show
 * every case (HS Final 2), everyone else's follow a rule by show, so
 * Came from has several sources with counts and some months a source never
 * touched (the zero state).
 *
 * alex: Dexter S02E01 and Black Doves S02E03–E05 Netflix sync (a single and
 * a run, tag on the head); Wednesday S02E07–E08 a mixed run (Plex, then
 * marked here); Severance S02E10 marked here (no tag); Midsomer Murders an
 * import; The Rings of Power Plex; The Gilded Age nothing known.
 */
const ALEX: Partial<
  Record<ShowKey, WatchSource | null | ((episode: number) => WatchSource)>
> = {
  blackDoves: 'netflix-sync',
  dexter: 'netflix-sync',
  gildedAge: null,
  midsomer: 'csv',
  ringsOfPower: 'plex',
  severance: 'here',
  wednesday: (episode) => (episode % 2 === 1 ? 'plex' : 'here'),
};

const ALEX_IDS = new Map(
  Object.entries(ALEX).map(([key, source]) => [
    showOf(key as ShowKey).id,
    source,
  ]),
);

/** Everyone else: by show (a fifth of shows each source, a fifth unknown) */
const BY_SHOW: ReadonlyArray<WatchSource | undefined> = [
  'netflix-sync',
  'plex',
  'csv',
  'here',
  undefined,
];

/** alex's other shows: half Netflix sync, half unknown (older marks) */
const sourceOf = (
  name: PersonName,
  item: WatchedItem,
): WatchSource | undefined => {
  if (name === 'alex') {
    const own = ALEX_IDS.get(item.seriesId);
    if (own !== undefined) {
      return typeof own === 'function'
        ? own(item.episodeNumber)
        : (own ?? undefined);
    }
    return item.seriesId % 2 === 0 ? 'netflix-sync' : undefined;
  }
  return BY_SHOW[item.seriesId % BY_SHOW.length];
};

/** The items with their source (none where nothing names it) */
export const withSources = (
  name: PersonName,
  items: ReadonlyArray<WatchedItem>,
): WatchedItem[] =>
  items.map((item) => {
    const source = sourceOf(name, item);
    return source ? { ...item, source } : item;
  });

/** `GET /user/:id/watched/sources`: per source, and the dated and undated ones nothing names */
export const sourceCounts = (
  items: ReadonlyArray<WatchedItem>,
  undated: number,
): WatchSourceCounts => {
  const sources = Object.fromEntries(
    WATCH_SOURCES.map((source) => [source, 0]),
  ) as Record<WatchSource, number>;
  let unknown = undated;
  for (const item of items) {
    if (item.seasonNumber === 0) {
      continue;
    }
    if (item.source) {
      sources[item.source] += 1;
    } else {
      unknown += 1;
    }
  }
  return { sources, unknown };
};
