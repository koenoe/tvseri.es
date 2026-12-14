import type { EpisodeRef, MarkWhen } from '@tvseri.es/schemas';

import { markCalls, sequence } from '../chain';
import {
  beforeTooLabel,
  beforeWhat,
  codeRange,
  episodeLabel,
  unmarkedMessage,
  unmarkedRunMessage,
} from '../copy';
import { codeOf, isWatched, openBefore } from '../progress';
import { recordOf } from '../state';
import { markToast, runToast, type ToastInput } from '../toasts';
import type { EpisodeCode, MarkingOp, SeriesBase, WatchRecord } from '../types';
import { toMarkWhen, type WhenChoice } from '../when';
import { type Core, SETTLED, settledOf } from './core';
import type { UndoToasts } from './undo';

/**
 * Episode marks and unmarks: the eye, a painted run, the picker's dates,
 * and the toast every mark shows (with Undo, and Use release dates for a
 * set). Quick Just-now marks of one run merge into one toast.
 */
export function createMarks(core: Core, { markUndo, unmarkToast }: UndoToasts) {
  const {
    actions,
    command,
    culminate,
    deps,
    merge,
    run,
    runOps,
    sendWithToast,
    signedIn,
    view,
  } = core;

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
      omitWhen?: boolean;
      extra?: Readonly<{ label: string; onClick: () => void }>;
    }>,
  ): ToastInput => {
    const { prior, refs, seriesId, unmarked, what } = input;
    return markToast({
      choice: input.choice,
      extra: input.extra,
      now: deps.now(),
      omitWhen: input.omitWhen,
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
    const toast = merged
      ? runToast(merged.refs, markUndo(seriesId, merged.prior, merged.refs))
      : startRun(seriesId, ref, label, where, prior, now);
    const sent = sendWithToast(seriesId, toast, () =>
      mark(seriesId, [ref], { kind: 'now' }),
    );
    // from the view before this mark, not a merged run's start
    culminate(seriesId, prior);
    return sent;
  }

  /**
   * A Just-now mark that starts a merge run: its own toast, which on the
   * page offers the open episodes before it ("Mark the N before too")
   */
  function startRun(
    seriesId: number,
    ref: EpisodeRef,
    label: string,
    where: 'page' | 'sheet',
    prior: SeriesBase,
    now: number,
  ) {
    const before =
      where === 'page' && !prior.prefs?.neverAskBefore
        ? openBefore(prior, ref)
        : [];
    merge.start(seriesId, ref, prior, now);
    return markedToast({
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
    });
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
   * A drag on the season line or the chips: one toast, "Marked S03E06–S03E09 ·
   * Just now" or "Unmarked S03E02–S03E04". Only episodes that change are sent.
   */
  function paintRun(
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
  }

  /**
   * The eye on a tile, a chip or the modal: watched → unmark; otherwise
   * (skipped included) mark Just now. On the page an out-of-order mark
   * offers "Mark the N before too"; quick marks merge into one toast.
   */
  function toggleEpisode(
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
  }

  return {
    markedToast,
    markOne,
    markWith,
    markWrite,
    paintRun,
    toggleEpisode,
  };
}

export type Marks = ReturnType<typeof createMarks>;
