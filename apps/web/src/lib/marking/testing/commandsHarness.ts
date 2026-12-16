import { vi } from 'vitest';

import { viewerTimeZone } from '@/lib/format/viewerZone';

import { createMarkingCommands } from '../commands';
import { airedInSeason, airedRegularEpisodes, codeOf } from '../progress';
import { createMarkingStore } from '../store';
import type { ToastInput } from '../toasts';
import type { SeriesSeed } from '../types';

/**
 * The marking commands over a seeded store and test doubles of the server
 * actions, for the command families' tests: The Bear, S3 E1 watched and
 * S3 E2 skipped unless `setup` is told otherwise.
 */

export const NOW = Date.UTC(2026, 10, 12, 21, 40);

export const SERIES = 136315;

export const ok = <T>(data: T) => Promise.resolve({ data, ok: true as const });

export function setup(
  options: Readonly<{
    signedIn?: boolean;
    now?: () => number;
    /** replaces the seed's seasons (The Bear S1 and S3 by default) */
    seasons?: SeriesSeed['seasons'];
    /** replaces the seed's watched episodes (S3 E1 by default) */
    watched?: SeriesSeed['watched'];
    /** replaces the seed's skipped episodes (S3 E2 by default) */
    skipped?: ReadonlyArray<string>;
    /** the show is on the watchlist */
    watchlisted?: boolean;
    /** the series has ended (`isOver`): caught up is Finished */
    over?: boolean;
  }> = {},
) {
  const store = createMarkingStore();
  store.getState().seed(
    {
      over: options.over ?? false,
      seasons: options.seasons ?? [
        { airedEpisodeCount: 4, episodeCount: 4, seasonNumber: 1 },
        { airedEpisodeCount: 10, episodeCount: 10, seasonNumber: 3 },
      ],
      seriesId: SERIES,
      status: {
        isFavorited: false,
        isWatchlisted: options.watchlisted ?? false,
        prefs: {
          firstTrackingAnsweredAt: null,
          neverAskBefore: false,
          skipped: options.skipped ?? ['S03E02'],
        },
      },
      watched: options.watched ?? [
        { episodeNumber: 1, seasonNumber: 3, watchedAt: 1000 },
      ],
    },
    'seed',
  );
  const toasts: ToastInput[] = [];
  const actions = {
    forgetNotThisShow: vi.fn(() => ok(undefined)),
    markEpisodes: vi.fn(
      (input: {
        episodes: ReadonlyArray<{
          seasonNumber: number;
          episodeNumber: number;
        }>;
      }) =>
        ok({
          watched: input.episodes.map((ep) => ({
            episodeNumber: ep.episodeNumber,
            runtime: 30,
            seasonNumber: ep.seasonNumber,
            watchedAt: NOW,
          })),
        }),
    ),
    markNextEpisode: vi.fn(),
    // the API's scope mark: every aired episode of the scope not skipped,
    // the watched ones as they were; answers with the scope's watched set
    markScope: vi.fn(
      (
        input: Readonly<{
          seasonNumber?: number;
          when: Readonly<{ kind: string }>;
        }>,
      ) => {
        const base = store.getState().series[SERIES]!.base;
        const aired =
          input.seasonNumber === undefined
            ? airedRegularEpisodes(base)
            : airedInSeason(base, input.seasonNumber);
        return ok({
          watched: aired
            .filter(
              (ref) =>
                base.watched[codeOf(ref)] ||
                !base.skipped.includes(codeOf(ref)),
            )
            .map((ref) => {
              const record = base.watched[codeOf(ref)];
              return {
                ...ref,
                runtime: 30,
                watchedAt: record?.watchedAt ?? NOW,
                ...((
                  record
                    ? record.dateUnknown
                    : input.when.kind === 'unknown'
                )
                  ? { dateUnknown: true as const }
                  : {}),
              };
            }),
        });
      },
    ),
    rememberNotThisShow: vi.fn(
      (input: Readonly<{ seriesId: number }>): Promise<unknown> =>
        ok({
          items: [
            {
              at: NOW,
              seriesId: input.seriesId,
              serviceTitle: 'Task',
              title: 'task',
            },
          ],
          show: 'Task (2025)',
        }),
    ),
    setInList: vi.fn(() => ok(undefined)),
    // the marks and the stop saved as sent (the store keeps its own records)
    stopAt: vi.fn(() =>
      ok({ prefs: { paused: 'stop', skipped: [] }, unmarked: [], watched: [] }),
    ),
    unmarkEpisodes: vi.fn(() => ok(undefined)),
    unmarkScope: vi.fn(() => ok(undefined)),
    // keeps every skip it is sent, as the API does for listed episodes
    // a stop lands where the API places it: the seed's last watch, S03E01
    updateSeriesPrefs: vi.fn(
      (
        _id: number,
        patch: Readonly<{
          paused?: string | null;
          skip?: ReadonlyArray<string>;
        }>,
      ) =>
        ok({
          firstTrackingAnsweredAt: null,
          neverAskBefore: false,
          paused: patch.paused ?? null,
          pausedAt: null,
          skipped: patch.skip ?? [],
          stoppedAt:
            patch.paused === 'stop' ? { at: NOW, code: 'S03E01' } : null,
        } as Readonly<Record<string, unknown>>),
    ),
  };
  const promptSignIn = vi.fn();
  const commands = createMarkingCommands({
    // biome-ignore lint/suspicious/noExplicitAny: test doubles of server actions
    actions: actions as any,
    isSignedIn: () => options.signedIn ?? true,
    now: options.now ?? (() => NOW),
    promptSignIn,
    store,
    // the run's own zone, as the browser passes its own
    timeZone: viewerTimeZone,
    toast: (toast) => toasts.push(toast),
  });
  const view = () => store.getState().series[SERIES]!.view;
  return { actions, commands, promptSignIn, store, toasts, view };
}

export const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

export const failed = () =>
  Promise.resolve({ error: 'failed', ok: false }) as never;
