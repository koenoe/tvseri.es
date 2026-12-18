import 'server-only';

import type {
  AppConnectionReview,
  AppConnectionReviewPage,
  ConnectionUnresolved,
  UnresolvedGroup,
} from '@tvseri.es/schemas';

import {
  entriesOf,
  type LooksWatchedItem,
  looksWatchedItems,
  type ReviewItem,
  reviewProblems,
  toReviewEntry,
} from '@/lib/connections/review/serviceReview';
import {
  markWatchedLabel,
  overflowLine,
  REVIEW_WORDS,
  skipAllQuestion,
  skipLabel,
} from '@/lib/connections/review/words';
import type { ServiceReviewPlan } from '@/lib/connections/serviceCard';
import {
  type ProblemItem,
  pickedEpisodeLabel,
  pickedSeriesLabel,
  problemGroups,
  rowLabel,
} from '@/lib/import/problems';
import {
  candidateLabel,
  episodeChipLabel,
  ITEM_COUNT,
  MANUAL_SEARCH_WORDS,
  noSeriesLine,
  PROBLEM_GROUP_WORDS,
  PROBLEM_ITEM_WORDS,
  seriesFoundLine,
  skipAllLabel,
  whichEpisodeLine,
} from '@/lib/import/problemWords';

type Groups = AppConnectionReviewPage['groups'];
type Group = Groups[number];
type Item = Group['items'][number];

/**
 * The web card's "To review" (`ServiceReview`) as data: the same grouping
 * (`problemGroups`, `looksWatchedItems`) and words, keyed so the app can
 * merge pages and fixes (`AppConnectionReviewSchema`'s rules).
 */

/** `{n}` stands for a count the app words as items close */
const N = '{n}';

/** What a fix sends back, and the row as the list names it */
const entriesFor = (
  item: ReviewItem,
  entries: ReadonlyArray<ConnectionUnresolved>,
): Item['entries'] =>
  entriesOf(item, entries).map((entry) => {
    const { key, row, watchedAt } = toReviewEntry(entry);
    return {
      key,
      label: rowLabel({
        episode: String(row.episode),
        season: String(row.season),
        title: row.title,
      }),
      row,
      watchedAt,
    };
  });

/**
 * The importer keys one-entry items by their place in the list, which a
 * page or a fix doesn't share: here they are keyed by the entry
 */
const keyOf = (
  item: ProblemItem,
  entries: ReadonlyArray<ConnectionUnresolved>,
): string => {
  if (item.kind !== 'episode-not-found') {
    return item.key;
  }
  const [first] = entriesOf(item, entries);
  return first ? `en:${first.key}` : item.key;
};

const askOf = (item: ProblemItem): Item['ask'] => {
  if (item.kind === 'ambiguous') {
    return {
      candidates: item.candidates.map((candidate) => ({
        id: candidate.id,
        label: candidateLabel(candidate, item.query),
        toast: pickedSeriesLabel(item, candidate),
      })),
      kind: 'series',
      prompt: PROBLEM_ITEM_WORDS.pickSeries,
    };
  }
  const { series } = item;
  if (
    item.kind === 'episode-not-found' &&
    series !== null &&
    item.episodes.length > 0
  ) {
    return {
      episodes: item.episodes.map((episode) => ({
        episodeNumber: episode.episodeNumber,
        label: episodeChipLabel(episode),
        seasonNumber: episode.seasonNumber,
        toast: pickedEpisodeLabel(series, episode),
      })),
      kind: 'episode',
      prompt: whichEpisodeLine(item),
      seriesId: series.id,
    };
  }
  return { kind: 'search' };
};

const problemItem = (
  item: ProblemItem,
  entries: ReadonlyArray<ConnectionUnresolved>,
): Item => ({
  ask: askOf(item),
  entries: entriesFor(item, entries),
  key: keyOf(item, entries),
  query: item.query,
  title: item.title,
  why: item.why,
});

const looksWatchedItem = (
  item: LooksWatchedItem,
  entries: ReadonlyArray<ConnectionUnresolved>,
): Item => {
  const picked = entriesFor(item, entries);
  return {
    ask: {
      kind: 'mark',
      markLabel: markWatchedLabel(item.title),
      pick: {
        episodeNumber: item.pick.episodeNumber,
        seasonNumber: item.pick.seasonNumber,
        seriesId: item.pick.seriesId,
      },
      skipLabel: skipLabel(item.title),
      toast: item.label,
    },
    entries: picked,
    key: item.key,
    query: picked[0]?.row.title ?? item.title,
    title: item.title,
    why: item.why,
  };
};

const group = (
  id: UnresolvedGroup,
  name: string,
  what: string,
  items: ReadonlyArray<Item>,
): Group => ({
  id,
  items: [...items],
  name,
  skipAll: {
    confirm: PROBLEM_ITEM_WORDS.skipAll,
    label: skipAllLabel(name),
    question: skipAllQuestion(name),
  },
  what,
});

/**
 * Entries as the card's three groups, in its order; `closed` are left out,
 * as the card leaves them (the review-merge rule's folds)
 */
export function reviewGroupsAnswer(
  entries: ReadonlyArray<ConnectionUnresolved>,
  closed: ReadonlySet<string> = new Set(),
): Groups {
  const { ambiguous, notFound } = problemGroups(
    reviewProblems(entries, closed),
  );
  const looksWatched = looksWatchedItems(entries, closed);
  return [
    group(
      'ambiguous',
      PROBLEM_GROUP_WORDS.ambiguous.name,
      PROBLEM_GROUP_WORDS.ambiguous.what.entries,
      ambiguous.map((item) => problemItem(item, entries)),
    ),
    group(
      'not-found',
      PROBLEM_GROUP_WORDS.notFound.name,
      PROBLEM_GROUP_WORDS.notFound.what,
      notFound.map((item) => problemItem(item, entries)),
    ),
    group(
      'looks-watched',
      REVIEW_WORDS.looksWatched.name,
      REVIEW_WORDS.looksWatched.what,
      looksWatched.map((item) => looksWatchedItem(item, entries)),
    ),
  ];
}

/** The count words with `{n}` where the web's count goes */
const countWords = (count: number, words: string) =>
  words.replace(String(count), N);

const REVIEW_ANSWER_WORDS: AppConnectionReview['words'] = {
  count: countWords(1, `${ITEM_COUNT.entries(1)} ${REVIEW_WORDS.settleTail}`),
  counts: countWords(2, `${ITEM_COUNT.entries(2)} ${REVIEW_WORDS.settleTail}`),
  item: countWords(1, ITEM_COUNT.entries(1)),
  items: countWords(2, ITEM_COUNT.entries(2)),
  markWatched: REVIEW_WORDS.markWatched,
  search: {
    ...MANUAL_SEARCH_WORDS,
    found: countWords(2, seriesFoundLine(2)),
    none: noSeriesLine('{query}'),
  },
  searchManually: PROBLEM_ITEM_WORDS.search,
  showMore: REVIEW_WORDS.showMore,
  showNext: REVIEW_WORDS.showNext,
  skip: PROBLEM_ITEM_WORDS.skip,
  skipAll: PROBLEM_ITEM_WORDS.skipAll,
};

/**
 * The detail's review list, as the web's card decides it
 * (`reviewPlanOf`): null when there's nothing to review, or when the first
 * page was worth reading and couldn't be read (the web leaves it out too);
 * the overflow alone needs no page.
 */
export function connectionReviewAnswer(
  plan: ServiceReviewPlan | null,
  page: Readonly<{
    items: ReadonlyArray<ConnectionUnresolved>;
    nextCursor: string | null;
  }> | null,
): AppConnectionReview | null {
  if (!plan || (plan.readPage && !page)) {
    return null;
  }
  const items = plan.readPage && page ? page.items : [];
  return {
    count: plan.count,
    groups: reviewGroupsAnswer(items),
    nextCursor: plan.readPage && page ? page.nextCursor : null,
    order: items.map(({ key }) => key),
    overflow: plan.overflow > 0 ? overflowLine(plan.overflow) : null,
    title: REVIEW_WORDS.title,
    words: REVIEW_ANSWER_WORDS,
  };
}
