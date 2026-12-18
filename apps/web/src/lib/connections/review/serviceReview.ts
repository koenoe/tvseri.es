import {
  type ConnectionUnresolved,
  episodeCode,
  type ReviewEntry,
  type ReviewPick,
} from '@tvseri.es/schemas';

import type { ActionError } from '@/lib/actions/result';
import type { ImportProblem } from '@/lib/import/contract';

import {
  type ProblemItem,
  pickedEpisodeLabel,
  rowLabel,
} from '@/lib/import/problems';

/**
 * A service's review list's rules, shared by the web's card, its actions
 * and the native app's answer: the entries as review items, and what a fix
 * or Skip answers. What a fix sends is in `@tvseri.es/schemas`
 * (`ReviewResolveInputSchema`). Isomorphic: no server imports.
 */

/**
 * What a Skip left the list with: the keys closed for good, and why it
 * stopped when a call failed part-way (the earlier calls' keys stay closed)
 */
export type DismissOutcome = Readonly<{
  closed: ReadonlyArray<string>;
  failed: ActionError | null;
}>;

/** A resolve's answer: what left the list, and what is still open (re-asked) */
export type ResolveOutcome = DismissOutcome &
  Readonly<{
    /** Entries the pick didn't settle, with the matcher's new question */
    open: ReadonlyArray<ConnectionUnresolved>;
    written: number;
  }>;

export type ReviewItem = Pick<ProblemItem, 'indexes' | 'key' | 'title'>;

/**
 * The entries as the importer's problems, so its grouping and review items
 * draw them: `index` is the entry's place in `entries` (which only grows,
 * so an item's indexes stay valid while others close). Suggestions are
 * not problems: `looksWatchedItems` draws them.
 */
export const reviewProblems = (
  entries: ReadonlyArray<ConnectionUnresolved>,
  closed: ReadonlySet<string>,
): ReadonlyArray<ImportProblem> =>
  entries.flatMap((entry, index) =>
    closed.has(entry.key) || entry.kind === 'looks-watched'
      ? []
      : [
          {
            candidates: entry.candidates,
            episodes: entry.episodes,
            index,
            kind: entry.kind,
            row: {
              episode: String(entry.row.episode),
              season: String(entry.row.season),
              title: entry.row.title,
            },
            series: entry.series,
          },
        ],
  );

/** An episode the service never saw finished, with a later one started after it */
export type LooksWatchedItem = ReviewItem &
  Readonly<{
    /** "S02E02" */
    code: string;
    /** As a fix's toast names it: "This City Is Ours S02E02" */
    label: string;
    /** Exactly its episode: Mark watched needs no question */
    pick: Extract<ReviewPick, Readonly<{ kind: 'episode' }>>;
    /** Under the group's name: "You started episode 3 after it" */
    reason: string;
    series: string;
    /** On its own: "Looks watched: you started episode 3 after it" */
    why: string;
  }>;

/** "started episode 3 after it": the later episode by its number in the same season, else by its code */
const startedAfter = (
  episode: Readonly<{ seasonNumber: number }>,
  after: NonNullable<ConnectionUnresolved['after']>,
) =>
  `started ${
    after.seasonNumber === episode.seasonNumber
      ? `episode ${after.episodeNumber}`
      : episodeCode(after)
  } after it`;

/** The suggestions, one item each, in the list's order */
export const looksWatchedItems = (
  entries: ReadonlyArray<ConnectionUnresolved>,
  closed: ReadonlySet<string>,
): ReadonlyArray<LooksWatchedItem> =>
  entries.flatMap((entry, index) => {
    const { after, episode, series } = entry;
    if (
      entry.kind !== 'looks-watched' ||
      closed.has(entry.key) ||
      !after ||
      !episode ||
      !series
    ) {
      return [];
    }
    return [
      {
        code: episodeCode(episode),
        indexes: [index],
        key: `lw:${entry.key}`,
        label: pickedEpisodeLabel(series, episode),
        pick: {
          episodeNumber: episode.episodeNumber,
          kind: 'episode',
          seasonNumber: episode.seasonNumber,
          seriesId: series.id,
        },
        reason: `You ${startedAfter(episode, after)}`,
        series: series.title,
        title: rowLabel({
          episode: String(episode.episodeNumber),
          season: String(episode.seasonNumber),
          title: series.title,
        }),
        why: `Looks watched: you ${startedAfter(episode, after)}`,
      },
    ];
  });

export const entriesOf = (
  item: ReviewItem,
  entries: ReadonlyArray<ConnectionUnresolved>,
): ReadonlyArray<ConnectionUnresolved> =>
  item.indexes.flatMap((index) => {
    const entry = entries[index];
    return entry ? [entry] : [];
  });

/** What a fix sends: only what the action reads */
export const toReviewEntry = ({
  key,
  row,
  watchedAt,
}: ConnectionUnresolved): ReviewEntry => ({ key, row, watchedAt });

/** The keys a fix or Skip closed, added to those already closed */
export const withClosed = (
  closed: ReadonlySet<string>,
  keys: ReadonlyArray<string>,
): ReadonlySet<string> => new Set([...closed, ...keys]);

/**
 * Entries the matcher asked again (a fix's `open`) replace theirs in place,
 * so their items keep their places in the list
 */
export const withReasked = (
  entries: ReadonlyArray<ConnectionUnresolved>,
  open: ReadonlyArray<ConnectionUnresolved>,
): ReadonlyArray<ConnectionUnresolved> => {
  const byKey = new Map(open.map((entry) => [entry.key, entry]));
  return entries.map((entry) => byKey.get(entry.key) ?? entry);
};

/**
 * Entries a later read brought that the list doesn't hold yet, appended (so
 * the loaded items' indexes stay put); the same list when none are new.
 */
export function withNewEntries(
  loaded: ReadonlyArray<ConnectionUnresolved>,
  read: ReadonlyArray<ConnectionUnresolved>,
): ReadonlyArray<ConnectionUnresolved> {
  const known = new Set(loaded.map(({ key }) => key));
  const added = read.filter(({ key }) => !known.has(key));
  return added.length > 0 ? [...loaded, ...added] : loaded;
}

/**
 * Where focus goes once an item leaves the list: the next item, else the
 * one before it, else nowhere (the list's own heading takes it).
 */
export function focusTargetAfter(
  order: ReadonlyArray<string>,
  key: string,
): string | null {
  const at = order.indexOf(key);
  if (at === -1) {
    return null;
  }
  return order[at + 1] ?? order[at - 1] ?? null;
}
