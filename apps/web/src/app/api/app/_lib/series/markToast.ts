import {
  type AiringBinge,
  type AppSeriesMarkInput,
  compareEpisodes,
  type EpisodeRef,
  episodeCode,
  type MarkVia,
  type MarkViaWhen,
  type MarkWhen,
} from '@tvseri.es/schemas';
import { SNOOZE_MS } from '@tvseri.es/utils';

import {
  beforeWhat,
  codeRange,
  episodeLabel,
  listMessage,
  markedMessage,
  markedToastTitle,
  neverAskMessage,
  SEEN_MESSAGE,
  STARTED_MESSAGE,
  scopeName,
  seenMessage,
  skippedMessage,
  snoozedMessage,
  stoppedMessage,
  unmarkedMessage,
  unmarkedRunMessage,
  unskippedMessage,
  upToWhat,
  WATCHING_AGAIN,
} from '@/lib/marking/copy';
import {
  codeOf,
  isStarted,
  parseCode,
  placementOf,
  upToPlan,
} from '@/lib/marking/progress';
import { stoppedPlace } from '@/lib/marking/stop';
import type { SeriesBase } from '@/lib/marking/types';
import { type WhenChoice, whenLabel } from '@/lib/marking/when';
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

/** The picker answer a command's date reads as: a date is a picked day */
const choiceOf = (when: MarkWhen): WhenChoice =>
  when.kind === 'date'
    ? { day: new Date(when.watchedAt), kind: 'day' }
    : { kind: when.kind };

/** The picker's words for a date: "Just now", "Yesterday", "I don’t remember when" */
const whenWords = (when: MarkWhen, now: number, timeZone: string): string =>
  whenLabel(choiceOf(when), now, timeZone);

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

type Mark = Extract<
  AppSeriesMarkInput,
  { kind: 'mark-episodes' | 'mark-scope' | 'mark-next' }
>;

/** The episodes a mark wrote: a scope's are the ones it changed */
function markedRefs(
  input: Mark,
  context: ToastInput,
): ReadonlyArray<EpisodeRef> {
  switch (input.kind) {
    case 'mark-episodes':
      return input.episodes;
    case 'mark-next':
      return context.marked ? [context.marked] : [];
    case 'mark-scope':
      return scopeCodes(context, input.seasonNumber)
        .filter((code) => changed(context.prior, context.after, code))
        .flatMap((code) => parseCode(code) ?? []);
  }
}

/** The date a mark was written with (Mark next's is Just now) */
function markWhen(input: Mark): MarkWhen | null {
  switch (input.kind) {
    case 'mark-episodes': {
      const when = input.episodes[0]?.when;
      return when && when.kind !== 'restore' ? when : null;
    }
    case 'mark-scope':
      return input.when;
    case 'mark-next':
      return { kind: 'now' };
  }
}

/**
 * The picker answer the press names; `day` is the command's own date, so
 * a command without one (an unmark) has no words for it
 */
const viaChoice = (
  when: MarkViaWhen,
  written: MarkWhen | null,
): WhenChoice | null =>
  when !== 'day' ? { kind: when } : written ? choiceOf(written) : null;

type Pressed = Readonly<{
  via: MarkVia;
  /** The episodes the command marked */
  refs: ReadonlyArray<EpisodeRef>;
  /** Its date; null for an unmark */
  written: MarkWhen | null;
  /** What the command's own toast names */
  what: string;
}>;

/**
 * The toast the web's own press shows (`markToast`): Seen it names the
 * series, Mark next the code alone, "Mark the N before too" counts them
 * (with the command's own when), I'm up to… the later episodes it
 * unmarks (without the date words from a press that offers none:
 * `omitWhen`), a picker answer its words and the scope it named. Null when
 * the press doesn't fit the command: the command's own wording stands.
 */
function pressTitle(
  { refs, via, what, written }: Pressed,
  { now, prior, timeZone, title }: ToastInput,
): string | null {
  const titled = (
    named: string,
    choice: WhenChoice | null,
    unmarked?: ReadonlyArray<EpisodeRef>,
    omitWhen?: boolean,
  ) =>
    choice &&
    markedToastTitle({
      choice,
      now,
      omitWhen,
      refs,
      skipped: prior.skipped,
      timeZone,
      unmarked,
      what: named,
    });
  const [only] = refs;
  switch (via.press) {
    case 'markSeen':
      return seenMessage(title);
    case 'markNext':
      return refs.length === 1 && only
        ? titled(episodeCode(only), { kind: 'now' })
        : null;
    case 'beforeToo':
      // Just now from the toast, release dates from the History card
      // (`BeforeAsk`): the command's own when
      return refs.length > 0 && written
        ? titled(beforeWhat(refs.length), choiceOf(written))
        : null;
    case 'markUpTo':
      return titled(
        upToWhat(via.upTo),
        viaChoice(via.when, written),
        upToPlan(prior, via.upTo).unmark,
        via.omitWhen,
      );
    case 'markEpisodes':
      // the whole series wins over a season: the wider scope it named
      return titled(
        via.wholeSeries
          ? scopeName()
          : via.seasonNumber === undefined
            ? what
            : scopeName(via.seasonNumber),
        viaChoice(via.when, written),
      );
  }
}

/** The command's own words, without a press */
function commandTitle(input: Mark, context: ToastInput): string | null {
  const { episodeTitle, marked, now, prior, timeZone } = context;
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
      return markedMessage({
        what: scopeName(input.seasonNumber),
        when: whenWords(input.when, now, timeZone),
      });
    case 'mark-next':
      return marked
        ? markedMessage({ what: episodeCode(marked), when: 'Just now' })
        : null;
  }
}

function markTitle(input: Mark, context: ToastInput): string | null {
  // a scope mark that changed nothing, or Mark next with nothing left,
  // has nothing to say, whatever the press
  if (
    (input.kind === 'mark-scope' &&
      !scopeChanged(context, input.seasonNumber)) ||
    (input.kind === 'mark-next' && !context.marked)
  ) {
    return null;
  }
  const refs = markedRefs(input, context);
  const pressed =
    input.via &&
    pressTitle(
      {
        refs,
        via: input.via,
        what:
          input.kind === 'mark-scope'
            ? scopeName(input.seasonNumber)
            : whatOf(refs, context.episodeTitle),
        written: markWhen(input),
      },
      context,
    );
  return pressed || commandTitle(input, context);
}

/**
 * An unmark's words. I'm up to… sends its unmark as a command of its own:
 * alone (nothing to mark) it still says what the press did
 */
function unmarkTitle(
  input: Extract<AppSeriesMarkInput, { kind: 'unmark-episodes' }>,
  context: ToastInput,
): string {
  const upTo =
    input.via?.press === 'markUpTo' &&
    pressTitle({ refs: [], via: input.via, what: '', written: null }, context);
  return (
    upTo ||
    (input.episodes.length === 1
      ? unmarkedMessage(whatOf(input.episodes, context.episodeTitle))
      : unmarkedRunMessage([...input.episodes].sort(compareEpisodes)))
  );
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
  const { input } = context;
  switch (input.kind) {
    case 'mark-episodes':
    case 'mark-scope':
    case 'mark-next': {
      const marked = markTitle(input, context);
      return marked && endedStop(context)
        ? `${marked} · ${WATCHING_AGAIN}`
        : marked;
    }
    case 'unmark-episodes':
      return unmarkTitle(input, context);
    case 'unmark-scope':
      return scopeChanged(context, input.seasonNumber)
        ? unmarkedMessage(scopeName(input.seasonNumber))
        : null;
    case 'set-in-list':
      return listTitle(input, context);
    case 'prefs':
      return prefsTitle(input.patch, context);
    case 'stop-at':
      return stoppedMessage(context.title, episodeCode(input.upTo));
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
