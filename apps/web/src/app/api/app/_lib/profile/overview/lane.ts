import 'server-only';

import type {
  AppProfileOverview,
  ListItemWithFacts,
  TvSeries,
} from '@tvseri.es/schemas';

import { loadSeriesOrNull } from '@/lib/series/loaders';

import { optionalProfileRead } from '../profileUser';

export type ListPage = Readonly<{ items: ReadonlyArray<ListItemWithFacts> }>;
export type OwnerOverview = NonNullable<AppProfileOverview['owner']>;
export type VisitorOverview = NonNullable<AppProfileOverview['visitor']>;
/** One of the owner's lanes as drawn (null is its failed block) */
export type OwnerLane<K extends keyof OwnerOverview> = NonNullable<
  OwnerOverview[K]
>;

/** A lane's series: null when it's gone, or when TMDB didn't answer */
export const showOf = (id: number): Promise<TvSeries | null> =>
  optionalProfileRead(loadSeriesOrNull(id));

/**
 * A preview's head: the shelf's total (`readCount`), the web's number. 0
 * when nothing is shown, as the web's empty block says; the items shown
 * when the counter didn't load, never a blank head.
 */
export const shelfTotal = (total: number | null, shown: number): number =>
  shown === 0 ? 0 : (total ?? shown);
