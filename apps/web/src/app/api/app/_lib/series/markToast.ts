import {
  type AiringBinge,
  type AppSeriesMarkInput,
  compareEpisodes,
  type EpisodeRef,
  episodeCode,
  type MarkWhen,
} from '@tvseri.es/schemas';
import { SNOOZE_MS } from '@tvseri.es/utils';

import {
  codeRange,
  episodeLabel,
  listMessage,
  markedMessage,
  neverAskMessage,
  SEEN_MESSAGE,
  STARTED_MESSAGE,
  scopeName,
  skippedMessage,
  snoozedMessage,
  stoppedMessage,
  unmarkedMessage,
  unmarkedRunMessage,
  unskippedMessage,
  WATCHING_AGAIN,
} from '@/lib/marking/copy';
import {
  codeOf,
  isStarted,
  parseCode,
  placementOf,
} from '@/lib/marking/progress';
import { stoppedPlace } from '@/lib/marking/stop';
import type { SeriesBase } from '@/lib/marking/types';
import { whenLabel } from '@/lib/marking/when';
import { waitToast } from '@/lib/series/bingeCopy';

import { endedStop, isRestore, scopeCodes } from './markUndo';

/**
 * The toast's words for the app's marking command, from the web's own
 * wording (`lib/marking/copy.ts`) as its commands compose it: the app shows
 * them as they come.
 */

export type ToastInput = Readonly<{
  input: AppSeriesMarkInput;
  prior: SeriesBase;
  after: SeriesBase;
  /** What `mark-next` marked (null: nothing was left) */
  marked: EpisodeRef | null;
  title: string;
  /** An episode's title, when its season's episodes are in hand */
  episodeTitle: (ref: EpisodeRef) => string | undefined;
  binge: AiringBinge | null;
  now: number;
  /** The viewer's IANA zone, for a picked day: 'utc' when unknown */
  timeZone: string;
}>;

/** "S03E05 Children" for one episode, "S03E05–S03E07" for a run */
function whatOf(
  refs: ReadonlyArray<EpisodeRef>,
  episodeTitle: ToastInput['episodeTitle'],
): string {
  const sorted = [...refs].sort(compareEpisodes);
  const [only] = sorted;
  return sorted.length === 1 && only
    ? episodeLabel(only, episodeTitle(only))
    : codeRange(sorted);
}

/** The picker's words for a date: "Just now", "Yesterday", "I don’t remember when" */
function whenWords(when: MarkWhen, now: number, timeZone: string): string {
  return when.kind === 'date'
    ? whenLabel({ day: new Date(when.watchedAt), kind: 'day' }, now, timeZone)
    : whenLabel({ kind: when.kind }, now, timeZone);
}

/** Whether a read changed the episode's mark or skip */
const changed = (prior: SeriesBase, after: SeriesBase, code: string) =>
  (prior.watched[code] !== undefined) !== (after.watched[code] !== undefined) ||
  prior.skipped.includes(code) !== after.skipped.includes(code);

/** A scope write that changed nothing has nothing to say */
const scopeChanged = (context: ToastInput, seasonNumber: number | undefined) =>
  scopeCodes(context, seasonNumber).some((code) =>
    changed(context.prior, context.after, code),
  );

function prefsTitle(
  patch: Extract<AppSeriesMarkInput, { kind: 'prefs' }>['patch'],
  context: ToastInput,
): string | null {
  const { after, binge, episodeTitle, now, title } = context;
  if (patch.paused === 'stop') {
    // where the stop was recorded, else its last watch (the line's rule)
    return stoppedMessage(title, stoppedPlace(after, true)?.code ?? null);
  }
  if (patch.paused === 'snooze') {
    return snoozedMessage(title, after.prefs?.snoozedUntil ?? now + SNOOZE_MS);
  }
  if (patch.neverAskBefore === true) {
    return neverAskMessage(title);
  }
  if (typeof patch.waitSeason === 'number' && binge) {
    return waitToast(title, binge);
  }
  const refs = (codes: ReadonlyArray<string> | undefined) =>
    (codes ?? []).flatMap((code) => parseCode(code) ?? []);
  const skipped = refs(patch.skip);
  if (skipped.length > 0) {
    return skippedMessage(whatOf(skipped, episodeTitle));
  }
  const unskipped = refs(patch.unskip);
  return unskipped.length > 0
    ? unskippedMessage(whatOf(unskipped, episodeTitle))
    : null;
}

function markTitle(context: ToastInput): string | null {
  const { episodeTitle, input, marked, now, prior, timeZone } = context;
  switch (input.kind) {
    case 'mark-episodes': {
      const [first] = input.episodes;
      if (!first || first.when.kind === 'restore') {
        return null;
      }
      const skipped = new Set(prior.skipped);
      return markedMessage({
        bulk: input.episodes.length > 1,
        skipped: input.episodes.filter((ref) => skipped.has(codeOf(ref)))
          .length,
        what: whatOf(input.episodes, episodeTitle),
        when: whenWords(first.when, now, timeZone),
      });
    }
    case 'mark-scope':
      return scopeChanged(context, input.seasonNumber)
        ? markedMessage({
            what: scopeName(input.seasonNumber),
            when: whenWords(input.when, now, timeZone),
          })
        : null;
    case 'mark-next':
      return marked
        ? markedMessage({ what: episodeCode(marked), when: 'Just now' })
        : null;
    default:
      return null;
  }
}

function listTitle(
  input: Extract<AppSeriesMarkInput, { kind: 'set-in-list' }>,
  { after, prior, title }: ToastInput,
): string {
  // the API parks the watchlist entry of a started series: the web says so
  // instead of saving one (`createToggleList`)
  const parked =
    input.list === 'watchlist' &&
    input.value &&
    isStarted(prior) &&
    after.status?.isWatchlisted !== true;
  if (!parked) {
    return listMessage(title, input.list, input.value);
  }
  const placed = placementOf(prior);
  return placed?.finished && !placed.upToDate ? SEEN_MESSAGE : STARTED_MESSAGE;
}

function titleOf(context: ToastInput): string | null {
  const { episodeTitle, input } = context;
  switch (input.kind) {
    case 'mark-episodes':
    case 'mark-scope':
    case 'mark-next': {
      const marked = markTitle(context);
      return marked && endedStop(context)
        ? `${marked} · ${WATCHING_AGAIN}`
        : marked;
    }
    case 'unmark-episodes':
      return input.episodes.length === 1
        ? unmarkedMessage(whatOf(input.episodes, episodeTitle))
        : unmarkedRunMessage([...input.episodes].sort(compareEpisodes));
    case 'unmark-scope':
      return scopeChanged(context, input.seasonNumber)
        ? unmarkedMessage(scopeName(input.seasonNumber))
        : null;
    case 'set-in-list':
      return listTitle(input, context);
    case 'prefs':
      return prefsTitle(input.patch, context);
  }
}

/** The toast for the command; null where the web shows none (an Undo) */
export function toastOf(
  context: ToastInput,
): Readonly<{ title: string }> | null {
  if (isRestore(context.input)) {
    return null;
  }
  const title = titleOf(context);
  return title === null ? null : { title };
}

/** A zone the app sent (`?tz=`), when it is one this runtime knows */
export function timeZoneOf(value: string | null): string {
  if (!value) {
    return 'utc';
  }
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return value;
  } catch {
    return 'utc';
  }
}
