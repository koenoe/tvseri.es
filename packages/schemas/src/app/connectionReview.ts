import * as v from 'valibot';

import { UNRESOLVED_GROUPS } from '../connections';
import {
  ReviewDismissInputSchema,
  ReviewResolveInputSchema,
} from '../review-input';

/**
 * A sync's review list in the native app: the web card's "To review"
 * (`ServiceReview`), grouped and worded on the server, page by page.
 *
 * Items are keyed so pages and fixes merge: `amb:{title}` and `sn:{title}`
 * gather a title's entries (one item however many pages they span),
 * `en:{entryKey}` and `lw:{entryKey}` are one entry each. The app holds the
 * list as the web's card does: its entries in the order they arrived
 * (`order`), each answered under an item with that item's words.
 * - A later page: entries whose keys aren't held go after the held ones, in
 *   its `order`, under their items; a key already held is ignored.
 * - A write: the keys in `closed` leave; an entry in `open` takes the place
 *   of the held entry with its key, now under its incoming item. Keys in
 *   neither (a write that stopped part-way) stay as they are.
 * The items are then the entries gathered by item key, in each group in the
 * order of their first entry in the list; Which series? then by most entries first
 * (ties keep that order). An item's `ask`, `why`, `query` and `title` are
 * the ones answered with its first entry, except a `series-not-found`
 * item's title: its `query` with more than one entry, else that entry's
 * `label`. `contract/rules/review-merge/` replays the web's own regrouping.
 * The counts are the items' entries, worded by `words.items`.
 */

/** An entry as a fix sends it back (`entries` of the resolve input) */
const AppReviewEntrySchema = v.strictObject({
  key: v.string(),
  /**
   * The row as the list names it ("Kingdom of Dreams: Season 1: Chapter
   * 1"); the app's own, never sent back
   */
  label: v.string(),
  row: v.strictObject({
    episode: v.union([v.string(), v.number()]),
    season: v.union([v.string(), v.number()]),
    title: v.string(),
  }),
  watchedAt: v.number(),
});

/** A chip that picks: its label, and the fix's toast name for it */
const AppReviewChipParts = {
  /** "2019 · Netflix", "E01 · Pilot" */
  label: v.string(),
  /** What the fix's toast calls it, sent as the resolve's `label` */
  toast: v.string(),
};

/**
 * What the item asks: `series`, a pick among its candidates (Which
 * series?); `episode`, the series' episodes behind Search manually (an
 * episode not found); `search`, Search manually alone (the app's search,
 * series only; the resolve answers the toast's name itself); `mark`, a
 * suggestion's Mark watched, the episode already known.
 */
const AppReviewAskSchema = v.variant('kind', [
  v.strictObject({
    candidates: v.array(
      v.strictObject({ ...AppReviewChipParts, id: v.number() }),
    ),
    kind: v.literal('series'),
    /** "Which one?" */
    prompt: v.string(),
  }),
  v.strictObject({
    episodes: v.array(
      v.strictObject({
        ...AppReviewChipParts,
        episodeNumber: v.number(),
        seasonNumber: v.number(),
      }),
    ),
    kind: v.literal('episode'),
    /** "Wednesday (2022) · Season 2: which episode was it?" */
    prompt: v.string(),
    seriesId: v.number(),
  }),
  v.strictObject({ kind: v.literal('search') }),
  v.strictObject({
    kind: v.literal('mark'),
    /** Mark watched's VoiceOver label: "Mark watched: Severance · S02E02" */
    markLabel: v.string(),
    pick: v.strictObject({
      episodeNumber: v.number(),
      seasonNumber: v.number(),
      seriesId: v.number(),
    }),
    /** Skip's VoiceOver label: "Skip: Severance · S02E02" */
    skipLabel: v.string(),
    /** The fix's toast name: "Severance S02E02" */
    toast: v.string(),
  }),
]);

const AppReviewItemSchema = v.strictObject({
  ask: AppReviewAskSchema,
  /** What a fix or Skip sends back (Skip: their keys) */
  entries: v.pipe(v.array(AppReviewEntrySchema), v.minLength(1)),
  key: v.string(),
  /** The title as written, for the search box */
  query: v.string(),
  /** "Top Boy", "Wednesday: Season 2: Part 1 Recap" */
  title: v.string(),
  /** "Two series have this name.", "Could not find episode “Recap”" */
  why: v.string(),
});

/**
 * A group, always all three in the web's order (Which series?, Not found,
 * Looks watched); a group without items isn't drawn. Skip all
 * (`…/review/dismiss-all`) closes the group's entries not loaded yet too,
 * after its question.
 */
const AppReviewGroupSchema = v.strictObject({
  id: v.picklist(UNRESOLVED_GROUPS),
  items: v.array(AppReviewItemSchema),
  /** "Which series?" */
  name: v.string(),
  skipAll: v.strictObject({
    /** The confirm's button, beside the app's own Cancel */
    confirm: v.string(),
    /** VoiceOver: "Skip all in Which series?" */
    label: v.string(),
    /** The confirm's question */
    question: v.string(),
  }),
  /** "Pick the right one and its episodes come in" */
  what: v.string(),
});

const AppReviewGroupsSchema = v.pipe(
  v.array(AppReviewGroupSchema),
  v.length(UNRESOLVED_GROUPS.length),
);

/** `GET /api/app/me/connections/:service/review?cursor=`: the next page */
export const AppConnectionReviewPageSchema = v.strictObject({
  groups: AppReviewGroupsSchema,
  /**
   * Show more's `cursor`; null on the last page. Show more stays while the
   * count is more than the entries loaded, and with no cursor it reads the
   * first page again (what a sync added since)
   */
  nextCursor: v.nullable(v.string()),
  /** The page's entry keys in the list's order (the groups don't keep it) */
  order: v.array(v.string()),
});

export type AppConnectionReviewPage = v.InferOutput<
  typeof AppConnectionReviewPageSchema
>;

/**
 * The detail's review list (`review`): the first page, the server's count
 * (pages not read yet included) and the overflow, told but never listed.
 */
export const AppConnectionReviewSchema = v.strictObject({
  ...AppConnectionReviewPageSchema.entries,
  /** The open entries on the server */
  count: v.number(),
  /** "12 more weren’t kept: the list was full"; null when none */
  overflow: v.nullable(v.string()),
  /** "To review" */
  title: v.string(),
  words: v.strictObject({
    /** "{n} entry the sync couldn’t settle · fix them here, or skip": one */
    count: v.string(),
    /** The same, any other count */
    counts: v.string(),
    /** An item's count: "{n} entry" */
    item: v.string(),
    /** "{n} entries" */
    items: v.string(),
    markWatched: v.string(),
    /** Search manually's search box, as the web's */
    search: v.strictObject({
      failed: v.string(),
      /** "{n} series found" */
      found: v.string(),
      /** "“{query}” · no series. …" */
      none: v.string(),
      placeholder: v.string(),
      searching: v.string(),
    }),
    /** "Search manually" */
    searchManually: v.string(),
    showMore: v.string(),
    /** "Show {n} more": the rows held but not drawn yet, ten at a time */
    showNext: v.string(),
    skip: v.string(),
    skipAll: v.string(),
  }),
});

export type AppConnectionReview = v.InferOutput<
  typeof AppConnectionReviewSchema
>;

/**
 * A write's part-way failure, worded (the earlier calls' keys stay
 * closed); null when it all went through
 */
const FailedSchema = v.nullable(v.string());

/**
 * `POST …/review/resolve`: a pick for one item's entries. `label` is the
 * toast's name for the pick (a chip's `toast`); without it the resolve
 * names the picked series itself (Search manually).
 */
export const AppConnectionResolveInputSchema = v.strictObject({
  ...ReviewResolveInputSchema.entries,
  label: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(200))),
});

/**
 * What a fix left: `closed` leave the list, `open` the entries asked again
 * (merged as the list's pages are); `toast` only when nothing failed
 */
export const AppConnectionResolvedSchema = v.strictObject({
  closed: v.array(v.string()),
  failed: FailedSchema,
  open: AppReviewGroupsSchema,
  toast: v.nullable(v.string()),
});

export type AppConnectionResolved = v.InferOutput<
  typeof AppConnectionResolvedSchema
>;

/** `POST …/review/dismiss`: Skip, one item's keys and its title (the toast's) */
export const AppConnectionDismissInputSchema = v.strictObject({
  ...ReviewDismissInputSchema.entries,
  title: v.pipe(v.string(), v.minLength(1), v.maxLength(1000)),
});

export const AppConnectionDismissedSchema = v.strictObject({
  closed: v.array(v.string()),
  failed: FailedSchema,
  toast: v.nullable(v.string()),
});

export type AppConnectionDismissed = v.InferOutput<
  typeof AppConnectionDismissedSchema
>;

/** `POST …/review/dismiss-all`: Skip all for one group */
export const AppConnectionDismissAllInputSchema = v.strictObject({
  group: v.picklist(UNRESOLVED_GROUPS),
});

export const AppConnectionDismissedAllSchema = v.strictObject({
  /** How many closed, the ones not loaded yet included */
  closed: v.number(),
  toast: v.string(),
});

export type AppConnectionDismissedAll = v.InferOutput<
  typeof AppConnectionDismissedAllSchema
>;
