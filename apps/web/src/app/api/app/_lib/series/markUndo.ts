import type { EpisodeCode } from '@tvseri.es/schemas';
import {
  type AppSeriesMarkInput,
  compareEpisodes,
  type EpisodeRef,
  episodeCode,
  MAX_EPISODES_PER_MARK_ACTION,
} from '@tvseri.es/schemas';
import { chunk, isStopped } from '@tvseri.es/utils';
import { prefsPatchOf } from '@/lib/marking/prefsPatch';
import { parseCode } from '@/lib/marking/progress';
import { restoreOf } from '@/lib/marking/restore';
import { restoreOps } from '@/lib/marking/state';
import { stopRestoredBy, stopUndoneBy } from '@/lib/marking/stop';
import type { MarkingOp, MarkingPrefs, SeriesBase } from '@/lib/marking/types';
import { waitRestoredBy } from '@/lib/marking/wait';

/**
 * Undo for the app's marking command, by the web's rules (`createUndo`,
 * `restoreOps`): it puts back exactly what the write changed, from the
 * viewer's marks before it (`prior`) and after it (`after`), as commands the
 * same route takes back.
 */

type Before = Readonly<{
  prior: SeriesBase;
  after: SeriesBase;
  /** What `mark-next` marked (null: nothing was left) */
  marked: EpisodeRef | null;
}>;

/** Every episode the viewer has a mark or a skip for, in either read */
const knownCodes = ({ after, prior }: Before): ReadonlyArray<EpisodeCode> => [
  ...new Set([
    ...Object.keys(prior.watched),
    ...Object.keys(after.watched),
    ...prior.skipped,
    ...after.skipped,
  ]),
];

const inScope = (code: EpisodeCode, seasonNumber: number | undefined) => {
  const ref = parseCode(code);
  // the whole series is its regular seasons (`eraseMarks`, `recordScopeMark`)
  return ref
    ? seasonNumber === undefined
      ? ref.seasonNumber > 0
      : ref.seasonNumber === seasonNumber
    : false;
};

/** The episodes with a mark or a skip in a scope: a season, or the whole series */
export const scopeCodes = (
  before: Before,
  seasonNumber: number | undefined,
): ReadonlyArray<EpisodeCode> =>
  knownCodes(before).filter((code) => inScope(code, seasonNumber));

/** The episodes the command wrote, the only ones its Undo may touch */
function touchedCodes(
  input: AppSeriesMarkInput,
  before: Before,
): ReadonlyArray<EpisodeCode> {
  switch (input.kind) {
    case 'mark-episodes':
    case 'unmark-episodes':
      return input.episodes.map(episodeCode);
    case 'mark-scope':
    case 'unmark-scope':
      return scopeCodes(before, input.seasonNumber);
    // its marks and the later episodes it took off: any regular episode
    case 'stop-at':
      return scopeCodes(before, undefined);
    case 'mark-next':
      return before.marked ? [episodeCode(before.marked)] : [];
    case 'prefs':
      return [...(input.patch.skip ?? []), ...(input.patch.unskip ?? [])];
    case 'set-in-list':
      return [];
  }
}

const byEpisode = (a: EpisodeCode, b: EpisodeCode) => {
  const left = parseCode(a);
  const right = parseCode(b);
  return left && right ? compareEpisodes(left, right) : 0;
};

/**
 * What a prefs press changed that its Undo puts back, as the web's toasts
 * do: a stop or a snooze (and the wait it ended), "Never for this show" and
 * a wait. Watching again, Ask again and Stop waiting have no toast there,
 * so no Undo.
 */
function prefsUndo(
  patch: Extract<AppSeriesMarkInput, { kind: 'prefs' }>['patch'],
  prior: SeriesBase,
): ReadonlyArray<MarkingOp> {
  const was = prior.prefs;
  const undo: { -readonly [K in keyof MarkingPrefs]?: MarkingPrefs[K] } = {};
  if (patch.paused === 'stop' || patch.paused === 'snooze') {
    undo.paused = was?.paused ?? null;
    if (was?.waitSeason) {
      undo.waitSeason = was.waitSeason;
    }
  }
  if (patch.neverAskBefore === true) {
    undo.neverAskBefore = was?.neverAskBefore ?? false;
  }
  if (typeof patch.waitSeason === 'number') {
    undo.waitSeason = was?.waitSeason ?? null;
  }
  return Object.keys(undo).length > 0 ? [{ kind: 'prefs', patch: undo }] : [];
}

/** The ops that undo the command, in the order the web runs them */
function undoOps(
  input: AppSeriesMarkInput,
  before: Before,
): ReadonlyArray<MarkingOp> {
  const { after, prior } = before;
  if (input.kind === 'set-in-list') {
    const status = (base: SeriesBase) =>
      input.list === 'favorites'
        ? base.status?.isFavorited
        : base.status?.isWatchlisted;
    const was = status(prior);
    return was !== undefined && was !== status(after)
      ? [{ kind: 'list', list: input.list, value: was }]
      : [];
  }
  const codes = [...touchedCodes(input, before)].sort(byEpisode);
  const episodes = restoreOps(prior, after, codes);
  if (input.kind === 'prefs') {
    return [...episodes, ...prefsUndo(input.patch, prior)];
  }
  // a mark that ended a wait or a stop puts it back, at the same place; a
  // write that stopped the show (`stop-at`) puts back the answer before
  const wait = waitRestoredBy(prior, after);
  const stop = stopRestoredBy(prior, after) ?? stopUndoneBy(prior, after);
  return [...episodes, ...(wait ? [wait] : []), ...(stop ? [stop] : [])];
}

const refsOf = (codes: ReadonlyArray<EpisodeCode>) =>
  codes.flatMap((code) => parseCode(code) ?? []);

/** An op as the commands that send it, split as one command takes them */
function commandsOf(op: MarkingOp): ReadonlyArray<AppSeriesMarkInput> {
  switch (op.kind) {
    case 'mark':
      return chunk(
        Object.entries(op.records).flatMap(([code, record]) => {
          const ref = parseCode(code);
          return ref ? [{ ...ref, when: restoreOf(record) }] : [];
        }),
        MAX_EPISODES_PER_MARK_ACTION,
      ).map((episodes) => ({ episodes, kind: 'mark-episodes' }));
    case 'unmark':
      return chunk(refsOf(op.codes), MAX_EPISODES_PER_MARK_ACTION).map(
        (episodes) => ({ episodes, kind: 'unmark-episodes' }),
      );
    case 'skip':
    case 'unskip':
      return chunk(op.codes, MAX_EPISODES_PER_MARK_ACTION).map((codes) => ({
        kind: 'prefs',
        patch: { [op.kind]: codes },
      }));
    case 'list':
      return [{ kind: 'set-in-list', list: op.list, value: op.value }];
    case 'prefs':
      return [{ kind: 'prefs', patch: prefsPatchOf(op.patch) }];
  }
}

/** Whether the command is itself an Undo: records put back as they were */
export const isRestore = (input: AppSeriesMarkInput): boolean =>
  input.kind === 'mark-episodes' &&
  input.episodes.every((episode) => episode.when.kind === 'restore');

/**
 * The commands that undo `input`, in order; null when it changed nothing,
 * or is an Undo itself (the web's Undo has no Undo)
 */
export function undoOf(
  input: AppSeriesMarkInput,
  before: Before,
): ReadonlyArray<AppSeriesMarkInput> | null {
  if (isRestore(input)) {
    return null;
  }
  const commands = undoOps(input, before).flatMap(commandsOf);
  return commands.length > 0 ? commands : null;
}

/** Whether the write ended a stop (a new watch of a regular episode does) */
export const endedStop = ({ after, prior }: Before): boolean =>
  isStopped(prior.prefs) && !isStopped(after.prefs);
