import {
  callsFor,
  createChains,
  type MarkingActions,
  type Result,
  refusedOf,
  type Send,
  savedOps,
  sequence,
  unmarkedOf,
  watchedOf,
} from '../chain';
import { ERROR_MESSAGE, PARTIAL_MESSAGE, WATCHING_AGAIN } from '../copy';
import { culminationOf } from '../culmination';
import { codeOf } from '../progress';
import { codesOp, libraryAfter, recordsFrom } from '../state';
import { isStoppedHere, stopEndedBy } from '../stop';
import type { MarkingStoreApi } from '../store';
import {
  createMergeRun,
  OUTDATED_TOAST,
  reportFailure,
  type ToastInput,
} from '../toasts';
import type { MarkingOp, SeriesBase } from '../types';
import { waitEndedBy } from '../wait';
import { stopFor } from './stopFor';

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
export type Started = 'refused' | 'nothing' | Promise<unknown>;

export const SETTLED: Promise<void> = Promise.resolve();

/** A press command's result: resolves once its write settled (`pressMark`) */
export const settledOf = (started: Started | undefined): Promise<unknown> =>
  started === undefined || typeof started === 'string' ? SETTLED : started;

/**
 * The write core every command family shares: optimistic store change →
 * server action → settle or roll back, the sign-in guard, and the one merge
 * run and write chain of the tab. Pure apart from its deps.
 */
export function createCore(deps: MarkingDeps) {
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
    const rollBackStop = stopFor(store, seriesId, begun);
    const result = await enqueue(seriesId, send);
    if (result.ok) {
      const watched = watchedOf(result);
      // A skip the API refused (an episode TMDB doesn't list) comes off again
      const refused = refusedOf(result);
      const unmarked = unmarkedOf(result);
      const corrections: MarkingOp[] = [
        ...codesOp('unmark', unmarked.map(codeOf)),
        ...(watched.length > 0
          ? [{ kind: 'mark', records: recordsFrom(watched) } as const]
          : []),
        ...codesOp('unskip', refused),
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

  /** What each show's next Undo also puts back (`onNextUndo`) */
  const alsoUndo = new Map<number, () => void>();

  /**
   * What the show's next Undo also puts back: state a caller keeps beside
   * the marks (the welcome's "picked on Watched"). The latest answer's
   * only (one toast at a time); null clears it.
   */
  const onNextUndo = (seriesId: number, putBack: (() => void) | null) => {
    if (putBack) {
      alsoUndo.set(seriesId, putBack);
    } else {
      alsoUndo.delete(seriesId);
    }
  };

  /** Every toast's Undo, a mark's or a list's: runs `onNextUndo`'s, once */
  const putBackOnUndo = (seriesId: number) => {
    const putBack = alsoUndo.get(seriesId);
    alsoUndo.delete(seriesId);
    putBack?.();
  };

  /** `ops` sent as the calls that make the API match them (Undo, the picker) */
  const runOps = (seriesId: number, ops: ReadonlyArray<MarkingOp>) =>
    run(seriesId, ops, () => sequence(callsFor(actions, seriesId, ops)), {
      restore: true,
    });

  /** A pref write as a run: `patch` in the store at once, `body` to the API */
  const savePrefs = (
    seriesId: number,
    patch: Extract<MarkingOp, { kind: 'prefs' }>['patch'],
    body: Parameters<MarkingActions['updateSeriesPrefs']>[1],
  ) =>
    run(seriesId, [{ kind: 'prefs', patch }], () =>
      actions.updateSeriesPrefs(seriesId, body),
    );

  return {
    actions,
    command,
    culminate,
    deps,
    enqueue,
    failureToast,
    merge,
    onNextUndo,
    putBackOnUndo,
    run,
    runOps,
    savePrefs,
    sendWithToast,
    signedIn,
    store,
    view,
  };
}

export type Core = ReturnType<typeof createCore>;
