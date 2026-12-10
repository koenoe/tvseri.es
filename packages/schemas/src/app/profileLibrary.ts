import * as v from 'valibot';

import { LibraryShelfSchema, WatchingFilterSchema } from '../library-page';
import {
  BULK_LIBRARY_OPS,
  BulkAddedAtSchema,
  bulkLibraryList,
} from '../marking';
import { PositiveIdSchema } from '../positive-id';
import { AppProfileRelationKindSchema } from './profileParts';

const AppLibraryCountsSchema = v.strictObject({
  all: v.number(),
  favourites: v.number(),
  finished: v.number(),
  stopped: v.number(),
  upToDate: v.number(),
  watching: v.number(),
  watchlist: v.number(),
});

const AppLibraryTileFactSchema = v.strictObject({
  bare: v.boolean(),
  kind: v.picklist([
    'binge',
    'ended',
    'favourite',
    'finished',
    'nextEpisode',
    'ongoing',
    'plain',
    'runtime',
    'seen',
    'snoozed',
    'stopped',
    'upToDate',
    'watching',
    'watchlist',
  ]),
  narrowText: v.nullable(v.string()),
  text: v.string(),
});

const AppLibraryTileSchema = v.strictObject({
  addedAt: v.number(),
  airing: v.boolean(),
  code: v.nullable(v.string()),
  hasAired: v.boolean(),
  heart: v.boolean(),
  historySeason: v.number(),
  id: v.number(),
  initial: v.string(),
  line: v.nullable(
    v.strictObject({
      aired: v.number(),
      watched: v.number(),
    }),
  ),
  meta: v.array(AppLibraryTileFactSchema),
  poster: v.string(),
  slug: v.string(),
  snoozedUntil: v.nullable(v.number()),
  title: v.string(),
  undated: v.boolean(),
  visitorRelation: v.nullable(
    v.strictObject({
      canAddWatchlist: v.boolean(),
      kind: AppProfileRelationKindSchema,
      label: v.string(),
      onWatchlist: v.boolean(),
    }),
  ),
});

const AppLibrarySuggestionSchema = v.strictObject({
  backdropColor: v.string(),
  inFavourites: v.boolean(),
  onWatchlist: v.boolean(),
  poster: v.string(),
  seriesId: v.number(),
  slug: v.string(),
  title: v.string(),
});

const AppProfileBulkActionSchema = v.picklist([
  'favourites-add',
  'favourites-remove',
  'resume',
  'stop',
  'watchlist-remove',
]);

export const AppProfileBulkInputSchema = v.pipe(
  v.strictObject({
    /** The web's bulk ops, so the app's Undo (`unstop`, the adds) goes through */
    action: v.picklist(BULK_LIBRARY_OPS),
    /**
     * Each series' original date on its list, by id: Undo of a removal
     * re-adds it there, as the web's bulk command's `addedAt`. Read by adds only
     */
    addedAt: v.optional(
      v.record(v.pipe(v.string(), v.regex(/^[1-9]\d*$/)), BulkAddedAtSchema),
    ),
    /** The web's bulk command's limits (`BulkLibraryInputSchema`) */
    seriesIds: bulkLibraryList(PositiveIdSchema),
  }),
  v.check(
    ({ addedAt = {}, seriesIds }) =>
      Object.keys(addedAt).every((id) => seriesIds.includes(Number(id))),
    'A date for a series the command doesn’t take',
  ),
);

export const AppProfileBulkResultSchema = v.strictObject({
  counts: AppLibraryCountsSchema,
  /** The series whose write failed: the app offers Try again for them */
  failed: v.array(PositiveIdSchema),
  updatedCount: v.number(),
});

/** `GET /api/app/u/[username]/library` */
export const AppProfileLibrarySchema = v.strictObject({
  before: v.number(),
  bulkAction: v.nullable(
    v.strictObject({
      kind: AppProfileBulkActionSchema,
      label: v.string(),
      shortLabel: v.string(),
    }),
  ),
  counts: AppLibraryCountsSchema,
  defaultShelf: LibraryShelfSchema,
  description: v.string(),
  earlierLabel: v.nullable(v.string()),
  empty: v.nullable(
    v.strictObject({
      body: v.string(),
      suggestions: v.array(AppLibrarySuggestionSchema),
      suggestionsKind: v.nullable(
        v.picklist(['favourites', 'pick-hero', 'popular', 'seen']),
      ),
      title: v.string(),
    }),
  ),
  episodesCount: v.number(),
  filter: v.nullable(WatchingFilterSchema),
  finishedCount: v.number(),
  fromLetter: v.nullable(v.string()),
  isOwner: v.boolean(),
  items: v.array(AppLibraryTileSchema),
  letters: v.array(v.string()),
  nextCursor: v.nullable(v.string()),
  prevCursor: v.nullable(v.string()),
  q: v.string(),
  shelf: LibraryShelfSchema,
  sort: v.string(),
  sorts: v.array(
    v.strictObject({
      id: v.string(),
      label: v.string(),
    }),
  ),
  title: v.string(),
  total: v.number(),
  username: v.string(),
  visitorFilters: v.nullable(
    v.strictObject({
      newCount: v.number(),
      sharedCount: v.number(),
    }),
  ),
  watchingFilters: v.nullable(
    v.strictObject({
      all: v.number(),
      snoozed: v.number(),
      waiting: v.number(),
    }),
  ),
  withFilter: v.nullable(v.picklist(['new', 'shared'])),
});

export type AppProfileLibrary = v.InferOutput<typeof AppProfileLibrarySchema>;
export type AppProfileBulkInput = v.InferOutput<
  typeof AppProfileBulkInputSchema
>;
export type AppProfileBulkResult = v.InferOutput<
  typeof AppProfileBulkResultSchema
>;
