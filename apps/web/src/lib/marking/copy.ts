import type { EpisodeCode, EpisodeRef } from '@tvseri.es/schemas';
import {
  type BulkLibraryOp,
  compareEpisodes,
  episodeCode,
  shortCode,
} from '@tvseri.es/schemas';
import { formatDuration, plural } from '@tvseri.es/utils';
import { formatMonthDay } from '@/lib/format/calendarDay';
import { codeOf } from './progress';
import { type WhenChoice, whenLabel } from './when';

/** The marking toast vocabulary: one line, "Marked Season 2 · Just now". */

/** A watch without a date: on its own, and after "Watched" where it stands alone */
export const UNDATED_LINE = 'Don’t remember when';
export const WATCHED_UNDATED = 'Watched · don’t remember when';

/** "E06–E09" (or one "E06"): a run inside one season */
export const shortCodeRange = (first: number, last: number) =>
  first === last ? shortCode(first) : `${shortCode(first)}–${shortCode(last)}`;

/**
 * A painted run's live label (the season line's, the history sheet's):
 * "Mark E6–E9" over "4 episodes · 2h 27m" (`minutes` given), "Unmark
 * E2–E4" over "3 episodes", or "E6–E9 · already watched" when nothing in
 * `span` would change. Empty for a run with no aired episode.
 */
export function runWords(
  span: ReadonlyArray<Readonly<{ episodeNumber: number }>>,
  {
    count,
    minutes,
    unmark,
    verb,
  }: Readonly<{
    /** episodes the release would change */
    count: number;
    minutes?: number;
    unmark: boolean;
    verb: string;
  }>,
): Readonly<{ title: string; detail: string }> {
  const first = span[0];
  const last = span[span.length - 1];
  const codes =
    first && last
      ? shortCodeRange(first.episodeNumber, last.episodeNumber)
      : '';
  if (count === 0) {
    return {
      detail: '',
      title: codes
        ? `${codes} · ${unmark ? 'nothing to unmark' : 'already watched'}`
        : '',
    };
  }
  const episodes = plural(count, 'episode');
  return {
    detail:
      minutes === undefined
        ? episodes
        : `${episodes} · ${formatDuration(minutes)}`,
    title: `${verb} ${codes}`,
  };
}

/**
 * A run of episodes in one line, lowest to highest whatever order they come
 * in: "S02E03–E05" inside one season (the E repeats),
 * "S01E04–S02E03" across seasons, one code for one episode (or the same one
 * twice), empty for none.
 */
export function episodeRun(refs: ReadonlyArray<EpisodeRef>): string {
  const sorted = [...refs].sort(compareEpisodes);
  const first = sorted[0];
  const last = sorted.at(-1);
  if (!first || !last) {
    return '';
  }
  if (compareEpisodes(first, last) === 0) {
    return episodeCode(first);
  }
  return first.seasonNumber === last.seasonNumber
    ? `${episodeCode(first)}–${shortCode(last.episodeNumber)}`
    : `${episodeCode(first)}–${episodeCode(last)}`;
}

/**
 * "S03E05 Children": an episode by name. Pass it as the `what` of marking
 * commands and `openPicker`.
 */
export const episodeLabel = (ref: EpisodeRef, title?: string) =>
  title ? `${episodeCode(ref)} ${title}` : episodeCode(ref);

/** "S03E02–S03E05" (or one code): a range, in the page and in toasts. */
export function codeRange(refs: ReadonlyArray<EpisodeRef>): string {
  const first = refs[0];
  const last = refs[refs.length - 1];
  if (!first || !last) {
    return '';
  }
  return refs.length === 1
    ? episodeCode(first)
    : `${episodeCode(first)}–${episodeCode(last)}`;
}

/** "up to S03E05": what I'm up to… marked, mid-sentence */
export const upToWhat = (ref: EpisodeRef) => `up to ${episodeCode(ref)}`;

/** "Marked Season 3 · Just now · incl. 1 skipped · unmarked S03E07–S03E08" */
export function markedMessage(
  input: Readonly<{
    what: string;
    when?: string;
    /** Skipped episodes the mark included (bulk marks only say so). */
    skipped?: number;
    bulk?: boolean;
    unmarked?: ReadonlyArray<EpisodeRef>;
  }>,
): string {
  const when = input.when ? ` · ${input.when}` : '';
  const skipped =
    input.skipped && input.bulk ? ` · incl. ${input.skipped} skipped` : '';
  const unmarked = input.unmarked?.length
    ? ` · unmarked ${codeRange(input.unmarked)}`
    : '';
  return `Marked ${input.what}${when}${skipped}${unmarked}`;
}

/**
 * A mark's toast title. A bulk mark (several episodes, or a scope named by
 * more than one code: "Season 1") counts the skipped episodes it took in.
 */
export function markedToastTitle(
  input: Readonly<{
    refs: ReadonlyArray<EpisodeRef>;
    what: string;
    choice: WhenChoice;
    now: number;
    /** The viewer's IANA zone: a picked day is named as their day */
    timeZone: string;
    /** The series' skipped episodes before the mark */
    skipped: ReadonlyArray<EpisodeCode>;
    unmarked?: ReadonlyArray<EpisodeRef>;
    /** Omit the when suffix where the caller offers no date choice (Welcome) */
    omitWhen?: boolean;
  }>,
): string {
  const skipped = new Set(input.skipped);
  return markedMessage({
    bulk: input.refs.length > 1 || !/^S\d+E\d+( |$)/.test(input.what),
    skipped: input.refs.filter((ref) => skipped.has(codeOf(ref))).length,
    unmarked: input.unmarked,
    what: input.what,
    when: input.omitWhen
      ? undefined
      : whenLabel(input.choice, input.now, input.timeZone),
  });
}

/** Whether a mark's toast offers "Use release dates": a bulk Just-now / no-date mark */
export const offersReleaseDates = (
  refs: ReadonlyArray<EpisodeRef>,
  choice: WhenChoice,
) => refs.length > 1 && (choice.kind === 'now' || choice.kind === 'unknown');

/** "Marked S03E05–S03E07 · Just now": merged Just-now marks and mark runs. */
export const runMessage = (refs: ReadonlyArray<EpisodeRef>) =>
  `Marked ${codeRange(refs)} · Just now`;

/** The whole-series scope, mid-sentence ("Marked the whole series · Just now") */
export const WHOLE_SHOW = 'the whole series';

/** A scope mark's name: "Season 3", or the whole series */
export const scopeName = (seasonNumber?: number) =>
  seasonNumber === undefined ? WHOLE_SHOW : `Season ${seasonNumber}`;

const capitalised = (text: string) =>
  `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** "Season 3 unmarked", "The whole series unmarked", "S03E05 Children unmarked" */
export const unmarkedMessage = (what: string) =>
  `${capitalised(what)} unmarked`;

/** "Marked Severance as seen": Seen it / Already seen, no date */
export const seenMessage = (title: string) => `Marked ${title} as seen`;

/** "Unmarked S03E02–S03E04" (an unmark run) */
export const unmarkedRunMessage = (refs: ReadonlyArray<EpisodeRef>) =>
  `Unmarked ${codeRange(refs)}`;

export const skippedMessage = (what: string) => `${capitalised(what)} skipped`;

/** "S03E05 Children no longer skipped": Not watched on skipped episodes only */
export const unskippedMessage = (what: string) =>
  `${capitalised(what)} no longer skipped`;

/** "Mark the one before too" / "Mark the 3 before too" */
export const beforeTooLabel = (count: number) =>
  `Mark the ${count === 1 ? 'one' : count} before too`;

/** "The one before" / "The 3 before": what the follow-up toast calls them. */
export const beforeWhat = (count: number) =>
  `The ${count === 1 ? 'one' : count} before`;

export const neverAskMessage = (title: string) =>
  `Won’t ask again for ${title}`;

export const USE_RELEASE_DATES = 'Use release dates';
/** The toast after a stop (with Undo): "Stopped The Bear at S02E03" */
export const stoppedMessage = (title: string, code: string | null) =>
  code ? `Stopped ${title} at ${code}` : `Stopped ${title}`;
/** The toast after a snooze (with Undo): "Snoozed The Bear · back Mar 4" */
export const snoozedMessage = (title: string, until: number) =>
  `Snoozed ${title} · back ${formatMonthDay(until)}`;
/** A mark's title, followed by "Watching again" when it ended a stop */
export const withWatchingAgain = (title: string, resumed: boolean) =>
  resumed ? `${title} · Watching again` : title;
/** Watchlist on a show already started: it lives in progress (or Finished) instead */
export const STARTED_MESSAGE = 'You’ve already started this series';
export const SEEN_MESSAGE = 'You’ve already seen this series';
/**
 * Seen it or an eye on a show (or a season: "Season 2") whose aired
 * episodes are all skipped, none watched: nothing to mark
 */
export const allSkippedMessage = (season?: string) =>
  season
    ? `Everything aired in ${season} is skipped`
    : 'Everything aired is skipped';
/** "Added Marvel Zombies to your watchlist" / "Removed … from your favourites" */
export const listMessage = (
  title: string,
  list: 'favorites' | 'watchlist',
  added: boolean,
) => {
  const name = list === 'favorites' ? 'favourites' : 'watchlist';
  return added
    ? `Added ${title} to your ${name}`
    : `Removed ${title} from your ${name}`;
};
export const SIGN_IN_MESSAGE = 'Please sign in to use this feature';
export const ERROR_MESSAGE = 'Couldn’t save that. It’s back as it was.';
/** A multi-request write that failed part-way: the saved part stays. */
export const PARTIAL_MESSAGE = 'Saved part of it. The rest is back as it was.';
/** The viewer's marks for a show didn't load: nothing is changed until they do */
export const UNAVAILABLE_MESSAGE =
  'Your progress for this series didn’t load, so nothing was changed.';

/** Wrong series remembered: "Netflix won’t match “Task” to Task (2025) again" */
export const notThisShowMessage = (
  service: string,
  serviceTitle: string,
  show: string,
) => `${service} won’t match “${serviceTitle}” to ${show} again`;

/** Wrong series with no title of the service known for the show */
export const noTitleToRememberMessage = (service: string) =>
  `${service} has no title to remember for this series`;

const series = (count: number) => `${count} series`;

/** What a Library bulk action did: "Removed 4 series from your watchlist" */
const BULK_DONE: Readonly<Record<BulkLibraryOp, (count: number) => string>> = {
  'favourites-add': (n) => `Added ${series(n)} to your favourites`,
  'favourites-remove': (n) => `Removed ${series(n)} from your favourites`,
  resume: (n) => `Watching ${series(n)} again`,
  stop: (n) => `Stopped ${series(n)}`,
  unstop: (n) => `${series(n)} no longer stopped`,
  'watchlist-add': (n) => `Added ${series(n)} to your watchlist`,
  'watchlist-remove': (n) => `Removed ${series(n)} from your watchlist`,
};

export const bulkDoneMessage = (op: BulkLibraryOp, count: number) =>
  BULK_DONE[op](count);

/** An add whose series were all on the list already */
const BULK_ALREADY: Readonly<Partial<Record<BulkLibraryOp, string>>> = {
  'favourites-add': 'Already in your favourites',
  'watchlist-add': 'Already on your watchlist',
};

export const bulkAlreadyMessage = (op: BulkLibraryOp): string | undefined =>
  BULK_ALREADY[op];

const BULK_FAILED: Readonly<Record<BulkLibraryOp, string>> = {
  'favourites-add': 'added',
  'favourites-remove': 'removed',
  resume: 'set to watching again',
  stop: 'stopped',
  unstop: 'put back',
  'watchlist-add': 'added',
  'watchlist-remove': 'removed',
};

/** "2 couldn’t be removed": the part of a bulk action that failed */
export const bulkFailedMessage = (op: BulkLibraryOp, count: number) =>
  `${count} couldn’t be ${BULK_FAILED[op]}`;
