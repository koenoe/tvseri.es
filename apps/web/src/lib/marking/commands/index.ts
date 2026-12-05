import {
  type AiringBinge,
  type EpisodeRef,
  episodeCode,
  type MarkWhen,
  type PausedChoice,
  serviceOfSource,
  type WaitSeason,
} from '@tvseri.es/schemas';
import { SNOOZE_MS } from '@tvseri.es/utils';
import { waitToast } from '@/lib/series/bingeCopy';
import { sourceName } from '@/lib/watchSource/look';

import {
  callsFor,
  createChains,
  type MarkingActions,
  markCalls,
  type Result,
  refusedOf,
  type Send,
  savedOps,
  sequence,
  settled,
  unmarkedOf,
  watchedOf,
} from '../chain';
import {
  allSkippedMessage,
  beforeTooLabel,
  beforeWhat,
  codeRange,
  ERROR_MESSAGE,
  episodeLabel,
  listMessage,
  markedMessage,
  neverAskMessage,
  noTitleToRememberMessage,
  notThisShowMessage,
  PARTIAL_MESSAGE,
  SEEN_MESSAGE,
  STARTED_MESSAGE,
  STOPPED_NOTICE,
  seenMessage,
  skippedMessage,
  snoozedMessage,
  stoppedMessage,
  UNAVAILABLE_MESSAGE,
  unmarkedMessage,
  unmarkedRunMessage,
  unskippedMessage,
  WATCHING_AGAIN,
  WHOLE_SHOW,
} from '../copy';
import { culminationOf } from '../culmination';
import {
  airedInSeason,
  airedRegularEpisodes,
  codeOf,
  episodeState,
  isStarted,
  isWatched,
  nextEpisode,
  openBefore,
  openEpisodes,
  openInSeason,
  parseCode,
  seriesProgress,
  upToPlan,
  watchedInSeason,
} from '../progress';
import {
  libraryAfter,
  recordOf,
  recordsFrom,
  restoreOps,
  withMembership,
} from '../state';
import {
  isStoppedHere,
  placeToStop,
  stopChangeOf,
  stopEndedBy,
  stopRestoredBy,
} from '../stop';
import type { MarkingStoreApi } from '../store';
import {
  createMergeRun,
  markToast,
  OUTDATED_TOAST,
  reportFailure,
  runToast,
  type ToastInput,
  type Undoable,
} from '../toasts';
import type { EpisodeCode, MarkingOp, SeriesBase, WatchRecord } from '../types';
import { waitEndedBy, waitRestoredBy } from '../wait';
import { toMarkWhen, type WhenChoice } from '../when';

/** The boundaries of the command layer; `useMarking` passes the real ones. */
export type MarkingDeps = Readonly<{
  actions: MarkingActions;
  isSignedIn: () => boolean;
  now: () => number;
  promptSignIn: () => void;
  /** The viewer's IANA zone, for the picker's dates and the toast's day */
  timeZone: () => string;
  store: MarkingStoreApi;
  toast: (input: ToastInput) => void;
}>;

/** What a command that writes starts with: its toast, then its requests */
type Write = Readonly<{ toast: ToastInput; send: () => Promise<unknown> }>;

/**
 * What `command` did: refused (no view, signed out), found nothing to write,
 * or started a write (its promise settles when the write has).
 */
type Started = 'refused' | 'nothing' | Promise<unknown>;

const SETTLED: Promise<void> = Promise.resolve();

/** A press command's result: resolves once its write settled (`pressMark`) */
const settledOf = (started: Started | undefined): Promise<unknown> =>
  started === undefined || typeof started === 'string' ? SETTLED : started;

/**
 * The marking commands: optimistic store change → server action → settle or
 * roll back, with the one toast (Undo, at most one more action) and the
 * sign-in prompt. Pure apart from its deps, so it is unit-tested.
 */
export function createMarkingCommands(deps: MarkingDeps) {
  const { actions, store } = deps;
  const merge = createMergeRun();
  const enqueue = createChains();

  const view = (seriesId: number) => store.getState().series[seriesId]?.view;

  /** The sign-in guard: false, with the sign-in prompt, when signed out */
  const signedIn = () => {
    if (deps.isSignedIn()) {
      return true;
    }
    deps.promptSignIn();
    return false;
  };

  const failureToast = (result: Extract<Result, { ok: false }>) =>
    reportFailure(deps, result.error);

  /**
   * After a write's optimistic change (a run applies it before its first
   * await): what it completed, from `prior`, plays on the show page. Only
   * the viewer's own commands call it; Undo and Try again never do.
   */
  function culminate(seriesId: number, prior: SeriesBase) {
    const next = view(seriesId);
    const completed = next ? culminationOf(prior, next) : null;
    if (completed) {
      store.getState().culminate(completed);
    }
  }

  /**
   * Sends, then shows the write's toast: the send applies the write at once,
   * so a mark that ended a stop says so ("Marked S02E04 · Just now ·
   * Watching again")
   */
  function sendWithToast<T>(
    seriesId: number,
    toast: ToastInput,
    send: () => T,
  ): T {
    const wasStopped = isStoppedHere(store.getState(), seriesId);
    const sent = send();
    const resumed = wasStopped && !isStoppedHere(store.getState(), seriesId);
    deps.toast(
      resumed
        ? { ...toast, title: `${toast.title} · ${WATCHING_AGAIN}` }
        : toast,
    );
    return sent;
  }

  /**
   * The start every write command shares: nothing without the show's view,
   * the sign-in guard, then `build` decides from the show what to write
   * (null: nothing to do). A write ends any merge run, shows its toast and
   * sends. `'refused'`: no view, or signed out; `'nothing'`: `build` found
   * nothing to write; else the write's promise. A write that completes the
   * show or a season plays it (`culminate`), unless `culminates` is false:
   * an answer about the past ("Finished it all", "Seen it").
   */
  function command(
    seriesId: number,
    build: (prior: SeriesBase) => Write | null,
    { culminates = true }: Readonly<{ culminates?: boolean }> = {},
  ): Started {
    const prior = view(seriesId);
    if (!prior || !signedIn()) {
      return 'refused';
    }
    const write = build(prior);
    if (!write) {
      return 'nothing';
    }
    merge.end();
    const sent = sendWithToast(seriesId, write.toast, write.send);
    if (culminates) {
      culminate(seriesId, prior);
    }
    return sent;
  }

  /**
   * The stop `ops` leave (`stopChangeOf`), here at once: every lane and
   * shelf drops or brings back the show, and the library ids' `stopped`
   * follow. Returns the rollback, given what the server saved: a mark that
   * ended a stop and saved a regular episode ended it there too.
   */
  function stopFor(seriesId: number, ops: ReadonlyArray<MarkingOp>) {
    const change = stopChangeOf(ops);
    if (change === undefined) {
      return () => {};
    }
    const prior = store.getState().stopped[seriesId];
    const apply = (value: boolean | undefined) => {
      store.getState().setStopped(seriesId, value);
      const stopped = value ?? false;
      store
        .getState()
        .updateLibraryIds((ids) =>
          withMembership(ids, 'stopped', [seriesId], stopped),
        );
    };
    apply(change);
    return (saved: ReadonlyArray<MarkingOp>) => {
      if (!change && stopEndedBy(true, saved)) {
        return;
      }
      if (store.getState().stopped[seriesId] === change) {
        apply(prior);
      }
    };
  }

  /**
   * A stop, a snooze, their Undo or Watching again: the prefs change at once (the
   * seeded view's, for the Remote and the hero line; every list's, through
   * `stopFor`), the pref is written, a refusal rolls back with the error
   * toast. An unseeded show (a Paused row) changes its lists only. Answers
   * the prefs as stored, or null when refused.
   */
  async function writeStop(
    seriesId: number,
    patch: Readonly<{
      // Undo puts back whatever answer the stop replaced
      paused: PausedChoice | null;
      waitSeason?: WaitSeason | null;
    }>,
  ) {
    const current = view(seriesId);
    const stoppedAt =
      patch.paused === 'stop' && current
        ? placeToStop(current, deps.now())
        : undefined;
    const op: MarkingOp = {
      kind: 'prefs',
      patch: {
        ...patch,
        ...(stoppedAt !== undefined && { stoppedAt }),
        // the API dates a snooze's end; any other answer ends it
        snoozedUntil: patch.paused === 'snooze' ? deps.now() + SNOOZE_MS : null,
        // a stopped or snoozed show waits for nothing (the API ends it in
        // the same write)
        ...((patch.paused === 'stop' || patch.paused === 'snooze') && {
          waitSeason: null,
        }),
      },
    };
    const id = current ? store.getState().begin(seriesId, op) : null;
    const rollBack = stopFor(seriesId, [op]);
    const result = await enqueue(seriesId, () =>
      actions.updateSeriesPrefs(seriesId, {
        paused: patch.paused,
        ...(patch.waitSeason !== undefined && {
          waitSeason: patch.waitSeason?.season ?? null,
        }),
      }),
    );
    if (result.ok) {
      if (id !== null) {
        store.getState().settle(seriesId, id);
      }
      return result.data;
    }
    if (id !== null) {
      store.getState().fail(seriesId, id);
    }
    rollBack([]);
    failureToast(result);
    return null;
  }

  /** The library ids follow the show's new state (In progress, Finished, lists) */
  function updateLibrary(seriesId: number) {
    const current = view(seriesId);
    if (current) {
      store
        .getState()
        .updateLibraryIds((ids) => libraryAfter(ids, seriesId, current));
    }
  }

  /**
   * Applies `ops` at once, sends, then settles (with the server's records).
   * On failure the store keeps exactly what the server saved (a multi-request
   * write can fail part-way) and rolls back the rest, with an error toast that
   * says which and offers Try again. `restore`: Undo putting marks back, no
   * new watching. `asSaved`: the answer is everything the write's scope
   * holds now (a scope mark), so the store takes it instead of `ops`.
   */
  async function run(
    seriesId: number,
    ops: ReadonlyArray<MarkingOp>,
    send: Send,
    {
      asSaved = false,
      restore = false,
    }: Readonly<{ asSaved?: boolean; restore?: boolean }> = {},
  ): Promise<boolean> {
    if (!signedIn()) {
      return false;
    }
    // A new watch of the season waited for ends the wait (the API does in
    // the same request): pending with the marks, so a refusal rolls it back
    const endsWait = restore ? null : waitEndedBy(view(seriesId), ops);
    // ...and a new watch of a regular episode ends a stop, as Keep
    const endsStop = restore
      ? null
      : stopEndedBy(isStoppedHere(store.getState(), seriesId), ops);
    const begun = [
      ...ops,
      ...(endsWait ? [endsWait] : []),
      ...(endsStop ? [endsStop] : []),
    ];
    const ids = begun.map((op) => store.getState().begin(seriesId, op));
    const rollBackStop = stopFor(seriesId, begun);
    const result = await enqueue(seriesId, send);
    if (result.ok) {
      const watched = watchedOf(result);
      // A skip the API refused (an episode TMDB doesn't list) comes off again
      const refused = refusedOf(result);
      const unmarked = unmarkedOf(result);
      const corrections: MarkingOp[] = [
        ...(unmarked.length > 0
          ? [{ codes: unmarked.map(codeOf), kind: 'unmark' } as const]
          : []),
        ...(watched.length > 0
          ? [{ kind: 'mark', records: recordsFrom(watched) } as const]
          : []),
        ...(refused.length > 0
          ? [{ codes: refused, kind: 'unskip' } as const]
          : []),
      ];
      ids.forEach((id, index) => {
        store
          .getState()
          .settle(
            seriesId,
            id,
            index === ids.length - 1 ? corrections : [],
            result.at,
            { replace: asSaved },
          );
      });
      updateLibrary(seriesId);
      return true;
    }
    const saved = result.partial ? savedOps(result.partial) : [];
    rollBackStop(saved);
    for (const id of ids) {
      store.getState().fail(seriesId, id);
    }
    store.getState().correct(seriesId, saved, result.at);
    if (saved.length > 0) {
      updateLibrary(seriesId);
    }
    merge.end();
    if (result.error === 'unauthenticated') {
      deps.promptSignIn();
    } else if (result.error === 'outdated') {
      deps.toast(OUTDATED_TOAST);
    } else {
      deps.toast({
        action: {
          label: 'Try again',
          onClick: () => {
            void run(seriesId, ops, send, { asSaved, restore });
          },
        },
        title: saved.length > 0 ? PARTIAL_MESSAGE : ERROR_MESSAGE,
        tone: 'error',
      });
    }
    return false;
  }

  /** `ops` sent as the calls that make the API match them (Undo, the picker) */
  const runOps = (seriesId: number, ops: ReadonlyArray<MarkingOp>) =>
    run(seriesId, ops, () => sequence(callsFor(actions, seriesId, ops)), {
      restore: true,
    });

  function undo({ codes, prior, seriesId }: Undoable) {
    merge.end();
    const current = view(seriesId);
    if (!current) {
      return;
    }
    // A mark that ended the wait for the full season puts it back with it,
    // and one that ended a stop stops the show again, at the same place
    const restored = waitRestoredBy(prior, current);
    const restopped = stopRestoredBy(prior, current);
    const ops = [
      ...restoreOps(prior, current, codes),
      ...(restored ? [restored] : []),
      ...(restopped ? [restopped] : []),
    ];
    if (ops.length > 0) {
      void runOps(seriesId, ops);
    }
  }

  /** Undo for a write to `refs` (and the later episodes it unmarked) */
  const markUndo = (
    seriesId: number,
    prior: SeriesBase,
    refs: ReadonlyArray<EpisodeRef>,
    unmarked: ReadonlyArray<EpisodeRef> = [],
  ) => {
    const codes = [...refs, ...unmarked].map(codeOf);
    return { label: 'Undo', onClick: () => undo({ codes, prior, seriesId }) };
  };

  /** A toast that names a change to `refs`, with Undo back to `prior` */
  const undoToast = (
    seriesId: number,
    prior: SeriesBase,
    refs: ReadonlyArray<EpisodeRef>,
    title: string,
    icon: NonNullable<ToastInput['icon']> = 'eye',
  ): ToastInput => ({
    action: markUndo(seriesId, prior, refs),
    icon,
    title,
  });

  /**
   * Not this show, for the toast of an unmark: offered when the episodes
   * it unmarked (`unmarked`, as `prior` had them) came from a sync. It
   * remembers that the service's titles matched to the show aren't it,
   * then the toast says so in place, with Undo to forget it again; a show
   * no title of the service is known for says that, quietly.
   */
  const notThisShow = (
    seriesId: number,
    prior: SeriesBase,
    unmarked: ReadonlyArray<EpisodeRef>,
  ): ToastInput['secondaryAction'] => {
    const service = unmarked
      .map((ref) => prior.watched[codeOf(ref)]?.source)
      .map((source) => (source ? serviceOfSource(source) : null))
      .find((found) => found !== null);
    if (!service) {
      return undefined;
    }
    const name = sourceName(`${service}-sync`);
    const remember = async () => {
      const result = await actions.rememberNotThisShow({ seriesId, service });
      if (!result.ok) {
        if (result.error === 'not-found') {
          deps.toast({ title: noTitleToRememberMessage(name) });
        } else {
          failureToast(result);
        }
        return;
      }
      const { items, show } = result.data;
      const first = items[0];
      if (!first) {
        return;
      }
      const forget = () => {
        for (const item of items) {
          void actions
            .forgetNotThisShow({ seriesId, service, title: item.title })
            .then((answer) => {
              if (!answer.ok) {
                failureToast(answer);
              }
            });
        }
      };
      deps.toast({
        action: { label: 'Undo', onClick: forget },
        title: notThisShowMessage(name, first.serviceTitle, show),
      });
    };
    return {
      label: 'Wrong series',
      onClick: () => {
        void remember();
      },
      stays: true,
    };
  };

  /**
   * An unmark's toast: Undo, and Not this show when what it unmarked
   * (`unmarked`, else `refs`) came from a sync
   */
  const unmarkToast = (
    seriesId: number,
    prior: SeriesBase,
    refs: ReadonlyArray<EpisodeRef>,
    title: string,
    unmarked: ReadonlyArray<EpisodeRef> = refs,
  ): ToastInput => {
    const offer = notThisShow(seriesId, prior, unmarked);
    return {
      ...undoToast(seriesId, prior, refs, title),
      ...(offer ? { secondaryAction: offer } : {}),
    };
  };

  /**
   * The toast of a mark of `refs` (`markToast`), with Undo back to `prior`
   * (`unmarked` included). `releaseDates`: offers "Use release dates", which
   * marks the same episodes again with their air dates.
   */
  const markedToast = (
    input: Readonly<{
      seriesId: number;
      prior: SeriesBase;
      refs: ReadonlyArray<EpisodeRef>;
      choice: WhenChoice;
      what: string;
      releaseDates?: boolean;
      unmarked?: ReadonlyArray<EpisodeRef>;
      extra?: Readonly<{ label: string; onClick: () => void }>;
    }>,
  ): ToastInput => {
    const { prior, refs, seriesId, unmarked, what } = input;
    return markToast({
      choice: input.choice,
      extra: input.extra,
      now: deps.now(),
      prior,
      refs,
      timeZone: deps.timeZone(),
      undo: markUndo(seriesId, prior, refs, unmarked),
      unmarked,
      useReleaseDates: input.releaseDates
        ? () =>
            markWith(seriesId, refs, { kind: 'release' }, what, {
              releaseDates: false,
            })
        : undefined,
      what,
    });
  };

  /** The store op and requests of a mark of `refs` with one date */
  function markWrite(
    seriesId: number,
    refs: ReadonlyArray<EpisodeRef>,
    when: MarkWhen,
  ) {
    const current = view(seriesId);
    const now = deps.now();
    const records: Record<EpisodeCode, WatchRecord> = {};
    for (const ref of refs) {
      const code = codeOf(ref);
      records[code] = recordOf(when, now, current?.watched[code]);
    }
    const op: MarkingOp = { kind: 'mark', records };
    const calls = markCalls(
      actions,
      seriesId,
      refs.map((ref) => ({ ...ref, when })),
    );
    return { calls, op };
  }

  /** Marks `refs` with one date; the core of every mark command. */
  function mark(
    seriesId: number,
    refs: ReadonlyArray<EpisodeRef>,
    when: MarkWhen,
  ) {
    const { calls, op } = markWrite(seriesId, refs, when);
    return run(seriesId, [op], () => sequence(calls));
  }

  function unmark(seriesId: number, refs: ReadonlyArray<EpisodeRef>) {
    return runOps(seriesId, [{ codes: refs.map(codeOf), kind: 'unmark' }]);
  }

  /** Marks `refs` with a picker answer and shows its toast. */
  function markWith(
    seriesId: number,
    refs: ReadonlyArray<EpisodeRef>,
    choice: WhenChoice,
    what: string,
    options: Readonly<{ releaseDates?: boolean }> = {},
  ): Promise<unknown> {
    // signed out, the picker always asks to sign in first
    if (!signedIn() || refs.length === 0) {
      return SETTLED;
    }
    return settledOf(
      command(seriesId, (prior) => ({
        send: () =>
          mark(seriesId, refs, toMarkWhen(choice, deps.now(), deps.timeZone())),
        toast: markedToast({
          choice,
          prior,
          refs,
          releaseDates: options.releaseDates !== false,
          seriesId,
          what,
        }),
      })),
    );
  }

  /**
   * One episode, Just now (the eye, a chip, the modal stub, Next up). Its
   * callers have guarded sign-in.
   */
  function markOne(
    seriesId: number,
    ref: EpisodeRef,
    label: string,
    where: 'page' | 'sheet',
  ): Promise<unknown> {
    const prior = view(seriesId);
    if (!prior) {
      return SETTLED;
    }
    const now = deps.now();
    const merged = merge.join(seriesId, ref, now);
    if (merged) {
      const sent = sendWithToast(
        seriesId,
        runToast(merged.refs, markUndo(seriesId, merged.prior, merged.refs)),
        () => mark(seriesId, [ref], { kind: 'now' }),
      );
      // from the view before this mark, not the run's start
      culminate(seriesId, prior);
      return sent;
    }
    const before =
      where === 'page' && !prior.prefs?.neverAskBefore
        ? openBefore(prior, ref)
        : [];
    merge.start(seriesId, ref, prior, now);
    const sent = sendWithToast(
      seriesId,
      markedToast({
        choice: { kind: 'now' },
        extra:
          before.length > 0
            ? {
                label: beforeTooLabel(before.length),
                onClick: () =>
                  markWith(
                    seriesId,
                    before,
                    { kind: 'now' },
                    beforeWhat(before.length),
                  ),
              }
            : undefined,
        prior,
        refs: [ref],
        seriesId,
        what: label,
      }),
      () => mark(seriesId, [ref], { kind: 'now' }),
    );
    culminate(seriesId, prior);
    return sent;
  }

  /** Unmarks `refs` with one toast ("Unmarked …") and Undo */
  function unmarkWith(
    seriesId: number,
    refs: ReadonlyArray<EpisodeRef>,
    title: string,
  ): Promise<unknown> {
    if (refs.length === 0) {
      return SETTLED;
    }
    return settledOf(
      command(seriesId, (prior) => ({
        send: () => unmark(seriesId, refs),
        toast: unmarkToast(seriesId, prior, refs, title),
      })),
    );
  }

  /**
   * The picker's Skipped: every episode it names becomes skipped, so a
   * watched one is unmarked first (an explicit choice in the picker, which
   * shows each episode's current state; Undo restores it).
   */
  function skipEpisodes(
    seriesId: number,
    refs: ReadonlyArray<EpisodeRef>,
    what: string,
  ) {
    if (refs.length === 0) {
      return;
    }
    command(seriesId, (prior) => {
      const watched = refs.filter((ref) => isWatched(prior, ref));
      const ops: MarkingOp[] = [
        ...(watched.length > 0
          ? [{ codes: watched.map(codeOf), kind: 'unmark' } as const]
          : []),
        { codes: refs.map(codeOf), kind: 'skip' },
      ];
      return {
        send: () => runOps(seriesId, ops),
        toast: undoToast(
          seriesId,
          prior,
          refs,
          skippedMessage(what),
          'skipped',
        ),
      };
    });
  }

  /** The picker's Not watched: unmarks the watched, unskips the skipped */
  function clearEpisodes(
    seriesId: number,
    refs: ReadonlyArray<EpisodeRef>,
    what: string,
  ) {
    if (refs.length === 0) {
      return;
    }
    command(seriesId, (prior) => {
      const watched = refs.filter((ref) => isWatched(prior, ref));
      const skipped = refs.filter(
        (ref) => episodeState(prior, ref) === 'skipped',
      );
      const ops: MarkingOp[] = [
        ...(watched.length > 0
          ? [{ codes: watched.map(codeOf), kind: 'unmark' } as const]
          : []),
        ...(skipped.length > 0
          ? [{ codes: skipped.map(codeOf), kind: 'unskip' } as const]
          : []),
      ];
      return ops.length === 0
        ? null
        : {
            send: () => runOps(seriesId, ops),
            toast:
              // Nothing was watched: it was never marked, only skipped
              watched.length === 0
                ? undoToast(seriesId, prior, refs, unskippedMessage(what))
                : unmarkToast(
                    seriesId,
                    prior,
                    refs,
                    unmarkedMessage(what),
                    watched,
                  ),
          };
    });
  }

  const scopeName = (seasonNumber?: number) =>
    seasonNumber === undefined ? WHOLE_SHOW : `Season ${seasonNumber}`;

  /** A mark of every open episode in `refs` with no date ("I don't remember") */
  const markScopeUnknown = (
    seriesId: number,
    refs: ReadonlyArray<EpisodeRef>,
  ) =>
    run(
      seriesId,
      [
        {
          kind: 'mark',
          records: Object.fromEntries(
            refs.map((ref) => [
              codeOf(ref),
              recordOf({ kind: 'unknown' }, deps.now()),
            ]),
          ),
        },
      ],
      () => actions.markScope({ seriesId, when: { kind: 'unknown' } }),
      { asSaved: true },
    );

  /**
   * Marks what is open in a season or the whole show Just now; skipped
   * episodes stay skipped (the API's scope mark leaves them too). `'nothing'`
   * when nothing is open.
   */
  function markOpenScope(seriesId: number, seasonNumber?: number): Started {
    return command(seriesId, (prior) => {
      const open =
        seasonNumber === undefined
          ? openEpisodes(prior)
          : openInSeason(prior, seasonNumber);
      if (open.length === 0) {
        return null;
      }
      const what = scopeName(seasonNumber);
      return {
        send: () => {
          const records = Object.fromEntries(
            open.map((ref) => [
              codeOf(ref),
              recordOf({ kind: 'now' }, deps.now()),
            ]),
          );
          return run(
            seriesId,
            [{ kind: 'mark', records }],
            () =>
              actions.markScope({
                seasonNumber,
                seriesId,
                when: { kind: 'now' },
              }),
            { asSaved: true },
          );
        },
        toast: markedToast({
          choice: { kind: 'now' },
          prior,
          refs: open,
          releaseDates: true,
          seriesId,
          what,
        }),
      };
    });
  }

  const commands = {
    /**
     * The first-tracking prompt: Just starting / Not now save the answer;
     * "Finished it all" marks every aired episode "I don't remember".
     */
    answerFirstTracking(
      seriesId: number,
      answer: 'starting' | 'not-now' | 'finished',
    ) {
      const patch = { firstTrackingAnsweredAt: deps.now() };
      const saveAnswer = () =>
        run(seriesId, [{ kind: 'prefs', patch }], () =>
          actions.updateSeriesPrefs(seriesId, { firstTrackingAnswered: true }),
        );
      if (answer !== 'finished') {
        void saveAnswer();
        return;
      }
      command(
        seriesId,
        (prior) => {
          const refs = openEpisodes(prior);
          return {
            // Two writes, two runs: a failed mark never takes the answer back.
            send: () =>
              Promise.all([saveAnswer(), markScopeUnknown(seriesId, refs)]),
            toast: markedToast({
              choice: { kind: 'unknown' },
              prior,
              refs,
              releaseDates: true,
              seriesId,
              what: WHOLE_SHOW,
            }),
          };
        },
        { culminates: false },
      );
    },

    /** Marks `refs` with one picker answer ("Marked S03E05 Children · Yesterday"). */
    markEpisodes: markWith,

    /**
     * Next up, Just now (the Remote's "Mark next"). Works on an unseeded show
     * too: the server finds Next up and the store picks it up when seeded.
     */
    async markNext(seriesId: number) {
      if (!signedIn()) {
        return null;
      }
      const current = view(seriesId);
      if (current) {
        const next = nextEpisode(current);
        if (next) {
          markOne(seriesId, next, episodeCode(next), 'page');
        }
        return next;
      }
      const result = await settled(() => actions.markNextEpisode({ seriesId }));
      if (!result.ok) {
        failureToast(result);
        return null;
      }
      // the show as the server has it after the write: the tile follows
      store.getState().seed(result.data.seed, JSON.stringify(result.data.seed));
      if (result.data.episode) {
        store.getState().countSaved(1);
        // a regular episode ended a stop made here (the API did, as Keep)
        const resumed =
          result.data.episode.seasonNumber > 0 &&
          store.getState().stopped[seriesId] === true;
        if (resumed) {
          stopFor(seriesId, [{ kind: 'prefs', patch: { paused: 'keep' } }]);
        }
        const marked = markedMessage({
          what: episodeCode(result.data.episode),
          when: 'Just now',
        });
        deps.toast({
          icon: 'eye',
          title: resumed ? `${marked} · ${WATCHING_AGAIN}` : marked,
        });
        // The seeded view holds the mark: its lists by the API's rule, so
        // a Next up that was the last one lands in Finished. Without it,
        // Next up is a regular episode: started, so its watchlist entry is
        // parked
        const seeded = view(seriesId);
        const episode = result.data.episode;
        store
          .getState()
          .updateLibraryIds((ids) =>
            seeded?.status && isWatched(seeded, episode)
              ? libraryAfter(ids, seriesId, seeded)
              : withMembership(
                  withMembership(ids, 'inProgress', [seriesId], true),
                  'watchlist',
                  [seriesId],
                  false,
                ),
          );
      }
      return result.data.episode;
    },

    /**
     * "Seen it" and "Already seen": I have seen this, stop suggesting it.
     * Marks every open aired episode with no date ("I don't remember", as
     * "Finished it all"), so nothing enters this year's stats or the dated
     * history; episodes already watched keep their dates and skipped ones
     * stay skipped (the API adds only what is open). A finished show is
     * left as it is, never unmarked: the press says it is already seen (or,
     * with every aired episode skipped and none watched, says that). The
     * toast names the show; its Undo removes exactly what this press added.
     */
    markSeen(seriesId: number, title: string) {
      command(
        seriesId,
        (prior) => {
          const open = openEpisodes(prior);
          if (open.length === 0) {
            // Nothing left to mark: say why, the button itself never changes.
            // Aired, all skipped and none watched is not seen: skipped stays
            // skipped
            const progress = seriesProgress(prior);
            deps.toast({
              title:
                progress.aired > 0 && !progress.isFinished
                  ? allSkippedMessage()
                  : SEEN_MESSAGE,
            });
            return null;
          }
          return {
            send: () => markScopeUnknown(seriesId, open),
            toast: undoToast(seriesId, prior, open, seenMessage(title)),
          };
        },
        { culminates: false },
      );
    },

    /**
     * "I'm up to…" (and the sheet's Up to here): marks every open episode up
     * to `ref` (earlier seasons included) and unmarks the later ones of its
     * season.
     */
    markUpTo(seriesId: number, ref: EpisodeRef, choice: WhenChoice) {
      command(seriesId, (prior) => {
        const { mark: refs, unmark: later } = upToPlan(prior, ref);
        if (refs.length === 0 && later.length === 0) {
          return null;
        }
        const what = `up to ${episodeCode(ref)}`;
        return {
          // One run: the unmark is sent only after the whole mark saved (a
          // failed press must not still remove progress), and Try again
          // redoes both
          send: () => {
            const marked =
              refs.length > 0
                ? [
                    markWrite(
                      seriesId,
                      refs,
                      toMarkWhen(choice, deps.now(), deps.timeZone()),
                    ),
                  ]
                : [];
            const unmarked: MarkingOp[] =
              later.length > 0
                ? [{ codes: later.map(codeOf), kind: 'unmark' }]
                : [];
            const ops = [...marked.map((write) => write.op), ...unmarked];
            const calls = [
              ...marked.flatMap((write) => write.calls),
              ...callsFor(actions, seriesId, unmarked),
            ];
            return run(seriesId, ops, () => sequence(calls));
          },
          toast: markedToast({
            choice,
            prior,
            refs,
            releaseDates: true,
            seriesId,
            unmarked: later,
            what,
          }),
        };
      });
    },

    /**
     * A drag on the season line or the chips: one toast, "Marked S03E06–S03E09 ·
     * Just now" or "Unmarked S03E02–S03E04". Only episodes that change are sent.
     */
    paintRun(
      seriesId: number,
      refs: ReadonlyArray<EpisodeRef>,
      direction: 'mark' | 'unmark',
    ) {
      const prior = view(seriesId);
      if (!prior) {
        return;
      }
      const todo = refs.filter((ref) =>
        direction === 'mark' ? !isWatched(prior, ref) : isWatched(prior, ref),
      );
      if (todo.length === 0) {
        return;
      }
      if (direction === 'unmark') {
        unmarkWith(seriesId, todo, unmarkedRunMessage(refs));
        return;
      }
      const what = codeRange(refs);
      command(seriesId, () => ({
        send: () => mark(seriesId, todo, { kind: 'now' }),
        toast: markedToast({
          choice: { kind: 'now' },
          prior,
          refs: todo,
          seriesId,
          what,
        }),
      }));
    },

    /**
     * Watching again (Q latched, Select on the Stopped shelf) and Back to
     * watching (a snoozed show's Q): Keep, so Paused asks only after new
     * watching; the place stays for a stop at the same spot. Quiet, as B's
     * unlatch.
     */
    async resume(seriesId: number): Promise<boolean> {
      if (!signedIn()) {
        return false;
      }
      return (await writeStop(seriesId, { paused: 'keep' })) !== null;
    },

    /**
     * "Never for this show" (with Undo); `value: false` is the sheet's quiet
     * "Ask again" (no toast).
     */
    setNeverAskBefore(seriesId: number, title: string, value = true) {
      const save = (neverAskBefore: boolean) =>
        run(seriesId, [{ kind: 'prefs', patch: { neverAskBefore } }], () =>
          actions.updateSeriesPrefs(seriesId, { neverAskBefore }),
        );
      if (!value) {
        void save(false);
        return;
      }
      deps.toast({
        action: {
          label: 'Undo',
          onClick: () => {
            void save(false);
          },
        },
        title: neverAskMessage(title),
      });
      void save(true);
    },

    /**
     * Wait for the full season (B), or stop waiting: the pref at once, the
     * toast with Undo when it starts (the server dates it with the same
     * binge day). Resolves whether the API took it.
     */
    setWait(
      seriesId: number,
      title: string,
      binge: AiringBinge,
      value: boolean,
    ): Promise<boolean> {
      const prior = view(seriesId)?.prefs?.waitSeason ?? null;
      const save = (waitSeason: WaitSeason | null) =>
        run(seriesId, [{ kind: 'prefs', patch: { waitSeason } }], () =>
          actions.updateSeriesPrefs(seriesId, {
            waitSeason: waitSeason?.season ?? null,
          }),
        );
      const done = save(
        value
          ? { at: deps.now(), season: binge.season, until: binge.date }
          : null,
      );
      if (value) {
        void done.then((ok) => {
          if (ok) {
            deps.toast({
              action: {
                label: 'Undo',
                onClick: () => {
                  void save(prior);
                },
              },
              title: waitToast(title, binge),
            });
          }
        });
      }
      return done;
    },

    /**
     * The date picker for one episode or a set: a When answer marks
     * (or re-dates) them all, Skipped makes them all skipped (watched ones
     * are unmarked first), Not watched clears them. `what` names them in the
     * toast ("S03E05 Children", "Season 3", "S03E06–S03E09").
     */
    setWhen(
      seriesId: number,
      refs: ReadonlyArray<EpisodeRef>,
      choice:
        | WhenChoice
        | Readonly<{ kind: 'skip' }>
        | Readonly<{ kind: 'unmark' }>,
      what: string,
    ) {
      if (choice.kind === 'skip') {
        skipEpisodes(seriesId, refs, what);
      } else if (choice.kind === 'unmark') {
        clearEpisodes(seriesId, refs, what);
      } else {
        markWith(seriesId, refs, choice, what);
      }
    },

    /**
     * Snooze (Paused's Snooze): the `paused: 'snooze'` pref, which the API
     * dates to end in 3 months (`snoozedUntil`). The toast says when it is
     * back, and its Undo puts the prefs back as they were. A lane that let
     * the show go takes it back at once (`onUndo`, optimistic); the page
     * refreshes only once the write has landed (`onUndone`), and a refused
     * write puts the snooze back (`onUndoFailed`). Back to watching is `resume`. Resolves whether the API took it.
     */
    async snooze(
      seriesId: number,
      title: string,
      options: Readonly<{
        onUndo?: () => void;
        onUndoFailed?: () => void;
        onUndone?: () => void;
      }> = {},
    ): Promise<boolean> {
      if (!signedIn()) {
        return false;
      }
      const prior = view(seriesId)?.prefs;
      const stored = await writeStop(seriesId, { paused: 'snooze' });
      if (!stored) {
        return false;
      }
      const wait = prior?.waitSeason ?? null;
      const until = stored.snoozedUntil ?? deps.now() + SNOOZE_MS;
      deps.toast({
        action: {
          label: 'Undo',
          onClick: () => {
            options.onUndo?.();
            // the page refreshes only once the write has landed, or it would
            // read the snooze still in place
            void writeStop(seriesId, {
              paused: prior?.paused ?? null,
              ...(wait && { waitSeason: wait }),
            }).then((undone) => {
              if (undone) {
                options.onUndone?.();
              } else {
                options.onUndoFailed?.();
              }
            });
          },
        },
        title: snoozedMessage(title, until),
      });
      return true;
    },

    /**
     * Stopped (Paused's Stopped, the Remote's Q): the `paused: 'stop'` pref,
     * placed by the API at the last watch. The show keeps its lists and
     * leaves every lane at once; the toast says where ("Stopped The Bear at
     * S02E03"), on a first stop ever who sees it, and its Undo puts the
     * prefs back as they were (the wait the stop ended too). Resolves
     * whether the API took it.
     */
    async stop(seriesId: number, title: string): Promise<boolean> {
      if (!signedIn()) {
        return false;
      }
      const prior = view(seriesId)?.prefs;
      const stored = await writeStop(seriesId, { paused: 'stop' });
      if (!stored) {
        return false;
      }
      const wait = prior?.waitSeason ?? null;
      deps.toast({
        action: {
          label: 'Undo',
          onClick: () => {
            void writeStop(seriesId, {
              paused: prior?.paused ?? null,
              ...(wait && { waitSeason: wait }),
            });
          },
        },
        ...(stored.firstStop && { note: STOPPED_NOTICE }),
        title: stoppedMessage(title, stored.stoppedAt?.code ?? null),
      });
      return true;
    },

    /**
     * The eye on a tile, a chip or the modal: watched → unmark; otherwise
     * (skipped included) mark Just now. On the page an out-of-order mark
     * offers "Mark the N before too"; quick marks merge into one toast.
     */
    toggleEpisode(
      seriesId: number,
      ref: EpisodeRef,
      options: Readonly<{ title?: string; where?: 'page' | 'sheet' }> = {},
    ) {
      const current = view(seriesId);
      if (!current || !signedIn()) {
        return SETTLED;
      }
      const label = episodeLabel(ref, options.title);
      if (isWatched(current, ref)) {
        return unmarkWith(seriesId, [ref], unmarkedMessage(label));
      }
      return markOne(seriesId, ref, label, options.where ?? 'page');
    },

    /**
     * Heart (favourites) or bookmark (watchlist). With `announce` (the show's
     * title) a toast names the change and offers Undo: for a control that
     * doesn't show the list's state as clearly as the heart or bookmark does.
     */
    toggleList(
      seriesId: number,
      list: 'favorites' | 'watchlist',
      announce?: string,
    ) {
      if (!signedIn()) {
        return;
      }
      const current = view(seriesId);
      const library = store.getState().library;
      const isOn = current?.status
        ? list === 'favorites'
          ? current.status.isFavorited
          : current.status.isWatchlisted
        : library.status === 'ready' && library.ids[list].includes(seriesId);
      const value = !isOn;
      // The API parks the watchlist entry of a show with a regular episode
      // watched, so saving one would silently undo itself at the next mark
      const started =
        (current ? isStarted(current) : false) ||
        (library.status === 'ready' &&
          (library.ids.inProgress.includes(seriesId) ||
            library.ids.watched.includes(seriesId)));
      if (list === 'watchlist' && value && started) {
        const seen =
          library.status === 'ready' && library.ids.watched.includes(seriesId);
        deps.toast({ title: seen ? SEEN_MESSAGE : STARTED_MESSAGE });
        return;
      }
      const setMembership = (on: boolean) =>
        store
          .getState()
          .updateLibraryIds((ids) => withMembership(ids, list, [seriesId], on));
      setMembership(value);
      if (announce) {
        deps.toast({
          action: {
            label: 'Undo',
            onClick: () => commands.toggleList(seriesId, list),
          },
          title: listMessage(announce, list, value),
        });
      }
      const send = () => actions.setInList({ list, seriesId, value });
      if (current) {
        void run(seriesId, [{ kind: 'list', list, value }], send).then((ok) => {
          if (!ok) {
            setMembership(!value);
          }
        });
        return;
      }
      void settled(send).then((result) => {
        if (!result.ok) {
          setMembership(!value);
          failureToast(result);
        }
      });
    },

    /**
     * A season (`seasonNumber`) or the whole show: marks everything open Just
     * now, skipped episodes left skipped, or unmarks it all when done (no
     * aired episode open, one watched at least: the show's Finished rule, so
     * a scope finished through skips is unmarked, its skips never turned
     * into watches). A scope the store knows no aired episodes for (an
     * unknown season, a show before its premiere) is never unmarked from
     * here; one whose aired episodes are all skipped changes nothing and
     * says so.
     */
    toggleScope(seriesId: number, seasonNumber?: number): Promise<unknown> {
      const opened = markOpenScope(seriesId, seasonNumber);
      if (opened !== 'nothing') {
        return settledOf(opened);
      }
      // markOpenScope found the view and a signed-in viewer
      return settledOf(
        command(seriesId, (prior) => {
          const aired =
            seasonNumber === undefined
              ? airedRegularEpisodes(prior)
              : airedInSeason(prior, seasonNumber);
          // The whole show keeps its specials (the API's rule)
          const watchedIn = (series: SeriesBase) =>
            seasonNumber === undefined
              ? Object.keys(series.watched).flatMap((code) => {
                  const ref = parseCode(code);
                  return ref && ref.seasonNumber > 0 ? [ref] : [];
                })
              : watchedInSeason(series, seasonNumber);
          const watched = watchedIn(prior);
          if (aired.length === 0) {
            return null;
          }
          if (watched.length === 0) {
            // Nothing open (markOpenScope found none) and nothing watched:
            // every aired episode is skipped, and skipped stays skipped
            deps.toast({
              title: allSkippedMessage(
                seasonNumber === undefined
                  ? undefined
                  : scopeName(seasonNumber),
              ),
            });
            return null;
          }
          return {
            send: () =>
              run(
                seriesId,
                [{ codes: watched.map(codeOf), kind: 'unmark' }],
                () =>
                  actions
                    .unmarkScope({ seasonNumber, seriesId })
                    .then((result) => {
                      // The API unmarked the scope as it has it: the base
                      // (server truth) now, not the view at the press
                      const base = store.getState().series[seriesId]?.base;
                      return result.ok && base
                        ? { ...result, data: { unmarked: watchedIn(base) } }
                        : result;
                    }),
              ),
            toast: unmarkToast(
              seriesId,
              prior,
              watched,
              unmarkedMessage(scopeName(seasonNumber)),
            ),
          };
        }),
      );
    },
  };

  /**
   * A show whose viewer read failed (`SeriesBase.unavailable`): every
   * command refuses it, so nothing writes against a guessed state (a toggle
   * could remove what is really there); the toast says why.
   */
  const blocked = (seriesId: number): boolean => {
    if (store.getState().series[seriesId]?.view.unavailable !== true) {
      return false;
    }
    deps.toast({ title: UNAVAILABLE_MESSAGE, tone: 'error' });
    return true;
  };
  return refuseUnavailable(commands, blocked);
}

/** What a refused command returns: its "nothing happened" value. */
const REFUSED: Readonly<Record<string, unknown>> = {
  markEpisodes: SETTLED,
  markNext: Promise.resolve(null),
  resume: Promise.resolve(false),
  stop: Promise.resolve(false),
  toggleEpisode: SETTLED,
  toggleScope: SETTLED,
};

/** Wraps every command (all take the show first) with the `blocked` check. */
function refuseUnavailable<T extends object>(
  commands: T,
  blocked: (seriesId: number) => boolean,
): T {
  const guarded: Record<string, unknown> = {};
  for (const [name, command] of Object.entries(commands)) {
    guarded[name] = (seriesId: number, ...rest: unknown[]) =>
      blocked(seriesId)
        ? REFUSED[name]
        : (command as (...args: unknown[]) => unknown)(seriesId, ...rest);
  }
  return guarded as T;
}

export type MarkingCommands = ReturnType<typeof createMarkingCommands>;
