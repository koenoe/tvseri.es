import type { EpisodeCode } from '@tvseri.es/schemas';
import { compareEpisodes, type EpisodeRef } from '@tvseri.es/schemas';
import type { ActionError } from '@/lib/actions/result';
import { OUTDATED_MESSAGE } from '@/lib/actions/saveFailed';
import {
  ERROR_MESSAGE,
  markedToastTitle,
  offersReleaseDates,
  runMessage,
  USE_RELEASE_DATES,
} from './copy';
import type { SeriesBase } from './types';
import type { WhenChoice } from './when';

/** The toast side of the marking commands: what each toast says and offers. */

export type ToastInput = Readonly<{
  id?: string;
  title: string;
  /** `error`: the warning glyph, in a slot of its own (not the marking slot) */
  tone?: 'default' | 'error';
  icon?: 'eye' | 'skipped';
  action?: Readonly<{ label: string; onClick: () => void }>;
  secondaryAction?: Readonly<{
    label: string;
    onClick: () => void;
    /** The toast stays: the action swaps it in place (`ToastAction`) */
    stays?: true;
  }>;
}>;

type ToastAction = NonNullable<ToastInput['action']>;

/**
 * What a refused write says: the sign-in prompt when the session is gone,
 * else the error toast. For writes whose failure offers nothing more.
 */
export function reportFailure(
  deps: Readonly<{
    promptSignIn: () => void;
    toast: (input: ToastInput) => void;
  }>,
  error: ActionError | undefined,
): void {
  if (error === 'unauthenticated') {
    deps.promptSignIn();
  } else if (error === 'outdated') {
    deps.toast(OUTDATED_TOAST);
  } else {
    deps.toast({ title: ERROR_MESSAGE, tone: 'error' });
  }
}

/** The tab is older than the site (`settled`): Reload, never Try again */
export const OUTDATED_TOAST: ToastInput = {
  action: { label: 'Reload', onClick: () => window.location.reload() },
  title: OUTDATED_MESSAGE,
  tone: 'error',
};

/** What an Undo puts back: the show as it was before, for these episodes */
export type Undoable = Readonly<{
  seriesId: number;
  prior: SeriesBase;
  codes: ReadonlyArray<EpisodeCode>;
}>;

/** Single Just-now marks within this window merge into one toast. */
const MERGE_WINDOW_MS = 2 * 60 * 1000;

type Run = {
  seriesId: number;
  refs: EpisodeRef[];
  prior: SeriesBase;
  at: number;
};

const sortRefs = (refs: ReadonlyArray<EpisodeRef>) =>
  [...refs].sort(compareEpisodes);

/**
 * Whether `ref` extends the run at either end in its season: the toast shows
 * the run as a range, which must not claim episodes in a gap or a special
 */
const nextTo = (refs: ReadonlyArray<EpisodeRef>, ref: EpisodeRef) => {
  const first = refs[0];
  const last = refs.at(-1);
  return (
    !!first &&
    !!last &&
    first.seasonNumber === ref.seasonNumber &&
    last.seasonNumber === ref.seasonNumber &&
    (ref.episodeNumber === first.episodeNumber - 1 ||
      ref.episodeNumber === last.episodeNumber + 1)
  );
};

/**
 * Quick Just-now marks of next-door episodes in one season merge into one
 * toast ("Marked E5–E7 · Just now") with one Undo back to before the first.
 * Any other command, or a mark away from the run, ends it.
 */
export function createMergeRun() {
  let run: Run | null = null;
  return {
    end: () => {
      run = null;
    },
    /** The merged run's refs and its prior, or null when `ref` starts a new one */
    join(seriesId: number, ref: EpisodeRef, now: number) {
      const merging =
        run &&
        run.seriesId === seriesId &&
        now - run.at < MERGE_WINDOW_MS &&
        nextTo(run.refs, ref)
          ? run
          : null;
      if (!merging) {
        return null;
      }
      merging.refs = sortRefs([...merging.refs, ref]);
      merging.at = now;
      return { prior: merging.prior, refs: merging.refs };
    },
    start(seriesId: number, ref: EpisodeRef, prior: SeriesBase, now: number) {
      run = { at: now, prior, refs: [ref], seriesId };
    },
  };
}

/** The merged run's toast: "Marked S03E05–S03E07 · Just now", with Undo */
export const runToast = (
  refs: ReadonlyArray<EpisodeRef>,
  undo: ToastAction,
): ToastInput => ({ action: undo, icon: 'eye', title: runMessage(refs) });

/**
 * The toast for a mark of `refs` with `choice`, with Undo and, for a bulk
 * Just-now / no-date mark given `useReleaseDates`, "Use release dates"
 * (unless `extra` takes that slot).
 */
export function markToast(
  input: Readonly<{
    prior: SeriesBase;
    refs: ReadonlyArray<EpisodeRef>;
    what: string;
    choice: WhenChoice;
    now: number;
    /** The viewer's IANA zone: a picked day is named as their day */
    timeZone: string;
    undo: ToastAction;
    useReleaseDates?: () => void;
    unmarked?: ReadonlyArray<EpisodeRef>;
    omitWhen?: boolean;
    extra?: Readonly<{ label: string; onClick: () => void }>;
  }>,
): ToastInput {
  const releaseDates = offersReleaseDates(input.refs, input.choice)
    ? input.useReleaseDates
    : undefined;
  return {
    action: input.undo,
    icon: 'eye',
    secondaryAction:
      input.extra ??
      (releaseDates
        ? { label: USE_RELEASE_DATES, onClick: releaseDates }
        : undefined),
    title: markedToastTitle({
      choice: input.choice,
      now: input.now,
      omitWhen: input.omitWhen,
      refs: input.refs,
      skipped: input.prior.skipped,
      timeZone: input.timeZone,
      unmarked: input.unmarked,
      what: input.what,
    }),
  };
}
