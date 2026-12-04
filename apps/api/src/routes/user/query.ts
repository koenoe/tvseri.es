import { FollowIncludeSchema, WatchSourceSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';

import { parseLimit } from '@/utils/query';

/**
 * Query params of the /user/:id read routes. Values stay strings where the
 * handlers parse them (dates: 400 on garbage; limit: clamped), the rest are
 * picklists instead of casts.
 */
const page = {
  cursor: v.optional(v.pipe(v.string(), v.maxLength(2048))),
  limit: v.optional(v.pipe(v.string(), v.maxLength(6))),
  sort_direction: v.optional(v.picklist(['asc', 'desc'])),
};

const dateRange = {
  end_date: v.optional(v.pipe(v.string(), v.maxLength(40))),
  start_date: v.optional(v.pipe(v.string(), v.maxLength(40))),
};

export const DateRangeQuerySchema = v.object(dateRange);

/** History's pages; `from`: only the watches from one source (Came from) */
export const HistoryQuerySchema = v.object({
  ...page,
  ...dateRange,
  from: v.optional(WatchSourceSchema),
});

/** `?include=facts` costs a facts lookup and a Watched query per item: the UI pages are 5 and 20 */
const LIST_FACTS_MAX_LIMIT = 24;

export const ListQuerySchema = v.pipe(
  v.object({
    ...page,
    ...dateRange,
    /** `facts`: each item gains `facts: ListItemFacts | null` (`limit` ≤ 24) */
    include: v.optional(v.picklist(['facts'])),
    sort_by: v.optional(v.picklist(['createdAt', 'title', 'position'])),
  }),
  v.check(
    (query) =>
      query.include !== 'facts' ||
      parseLimit(query.limit, { max: Number.POSITIVE_INFINITY }) <=
        LIST_FACTS_MAX_LIMIT,
    `limit is at most ${LIST_FACTS_MAX_LIMIT} with include=facts`,
  ),
);

/**
 * `?include=state` on a viewer's watched or list write: its answer gains
 * `state` (`WriteState`), the touched shows as they are after it. Asked
 * for, as it costs reads the web's writes don't need.
 */
const include = { include: v.optional(v.literal('state')) };

/** A write that answers only `include=state` */
export const WriteStateQuerySchema = v.object(include);

/** `?view=progress|track` on a series' watched episodes and the marks' answers */
export const WatchedViewQuerySchema = v.object({
  view: v.optional(v.picklist(['progress', 'track'])),
});

/** A scope mark: `view` and `include=state` */
export const ScopeMarkQuerySchema = v.object({
  ...WatchedViewQuerySchema.entries,
  ...include,
});

/**
 * `?restore=true` on a batch mark: Undo putting marks back, no new
 * watching (a stopped show stays stopped); `include=state`
 */
export const BatchMarkQuerySchema = v.object({
  ...include,
  restore: v.optional(v.literal('true')),
});

/** `?include=watching` reads two small items per row: the Circle pages are 24 */
const FOLLOW_WATCHING_MAX_LIMIT = 24;

/** The follow lists: a page, plus `include=watching` (each row gains `watching`, `limit` ≤ 24) */
export const FollowListQuerySchema = v.pipe(
  v.object({ ...page, include: v.optional(FollowIncludeSchema) }),
  v.check(
    (query) =>
      query.include !== 'watching' ||
      parseLimit(query.limit, { max: Number.POSITIVE_INFINITY }) <=
        FOLLOW_WATCHING_MAX_LIMIT,
    `limit is at most ${FOLLOW_WATCHING_MAX_LIMIT} with include=watching`,
  ),
);
