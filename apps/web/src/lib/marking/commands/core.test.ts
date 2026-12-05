import { MAX_EPISODES_PER_MARK_ACTION } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import { viewerTimeZone } from '@/lib/format/viewerZone';
import {
  airedInSeason,
  airedRegularEpisodes,
  codeOf,
  parseCode,
} from '../progress';
import { isStoppedHere } from '../stop';
import { createMarkingStore } from '../store';
import type { ToastInput } from '../toasts';
import type { SeriesSeed } from '../types';
import { createMarkingCommands } from './index';

const NOW = Date.UTC(2026, 10, 12, 21, 40);
const SERIES = 136315;

const ok = <T>(data: T) => Promise.resolve({ data, ok: true as const });

function setup(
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

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const failed = () => Promise.resolve({ error: 'failed', ok: false }) as never;

describe('toggleEpisode', () => {
  let t: ReturnType<typeof setup>;
  beforeEach(() => {
    t = setup();
  });

  it('marks Just now at once, then settles with the server record', async () => {
    t.commands.toggleEpisode(
      SERIES,
      { episodeNumber: 5, seasonNumber: 3 },
      {
        title: 'Children',
      },
    );
    expect(t.view().watched.S03E05).toEqual({ runtime: 0, watchedAt: NOW });
    await flush();
    expect(t.view().watched.S03E05).toEqual({ runtime: 30, watchedAt: NOW });
    expect(t.actions.markEpisodes).toHaveBeenCalledWith({
      episodes: [{ episodeNumber: 5, seasonNumber: 3, when: { kind: 'now' } }],
      seriesId: SERIES,
    });
  });

  it('out of order on the page: the toast offers the ones before', () => {
    t.commands.toggleEpisode(
      SERIES,
      { episodeNumber: 5, seasonNumber: 3 },
      {
        title: 'Children',
      },
    );
    expect(t.toasts.at(-1)?.title).toBe('Marked S03E05 Children · Just now');
    // E2 is skipped, so only E3 and E4 are open before E5
    expect(t.toasts.at(-1)?.secondaryAction?.label).toBe(
      'Mark the 2 before too',
    );
  });

  it('"Mark the ones before too" counts at once, before either write answers', () => {
    t.commands.toggleEpisode(
      SERIES,
      { episodeNumber: 5, seasonNumber: 3 },
      { title: 'Children' },
    );
    t.toasts.at(-1)?.secondaryAction?.onClick();
    expect(Object.keys(t.view().watched).sort()).toEqual([
      'S03E01',
      'S03E03',
      'S03E04',
      'S03E05',
    ]);
  });

  it('quick Just-now marks merge into one toast and one Undo', async () => {
    t.commands.toggleEpisode(SERIES, { episodeNumber: 3, seasonNumber: 3 });
    t.commands.toggleEpisode(SERIES, { episodeNumber: 4, seasonNumber: 3 });
    expect(t.toasts.at(-1)?.title).toBe('Marked S03E03–S03E04 · Just now');
    await flush();
    t.toasts.at(-1)?.action?.onClick();
    expect(t.view().watched.S03E03).toBeUndefined();
    expect(t.view().watched.S03E04).toBeUndefined();
    await flush();
    expect(t.actions.unmarkEpisodes).toHaveBeenCalledWith({
      episodes: [
        { episodeNumber: 3, seasonNumber: 3 },
        { episodeNumber: 4, seasonNumber: 3 },
      ],
      seriesId: SERIES,
    });
  });

  it('a Just-now mark away from the run starts its own toast', () => {
    t.commands.toggleEpisode(SERIES, { episodeNumber: 3, seasonNumber: 3 });
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    // "S03E03–S03E05" would claim S03E04 was marked too
    expect(t.toasts.at(-1)?.title).toBe('Marked S03E05 · Just now');
  });

  it('a watched episode is unmarked', async () => {
    t.commands.toggleEpisode(
      SERIES,
      { episodeNumber: 1, seasonNumber: 3 },
      {
        title: 'Tomorrow',
      },
    );
    expect(t.view().watched.S03E01).toBeUndefined();
    expect(t.toasts.at(-1)?.title).toBe('S03E01 Tomorrow unmarked');
  });

  it('a skipped episode is marked watched and loses its skip', () => {
    t.commands.toggleEpisode(SERIES, { episodeNumber: 2, seasonNumber: 3 });
    expect(t.view().skipped).toEqual([]);
    expect(t.view().watched.S03E02).toBeDefined();
    // "incl. N skipped" is for bulk marks; one episode never says it
    expect(t.toasts.at(-1)?.title).toBe('Marked S03E02 · Just now');
  });

  it('rolls back and shows the error toast with Try again', async () => {
    t.actions.markEpisodes.mockImplementationOnce(
      () => Promise.resolve({ error: 'failed', ok: false }) as never,
    );
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    await flush();
    expect(t.view().watched.S03E05).toBeUndefined();
    expect(t.toasts.at(-1)).toMatchObject({
      action: { label: 'Try again' },
      tone: 'error',
    });
  });

  it('a tab older than the site offers a reload, not a Try again that fails the same way', async () => {
    // what Next throws when a newer deployment no longer has this action
    const gone = Object.assign(new Error('Server Action was not found'), {
      name: 'UnrecognizedActionError',
    });
    t.actions.markEpisodes.mockImplementationOnce(() => Promise.reject(gone));
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    await flush();
    expect(t.view().watched.S03E05).toBeUndefined();
    expect(t.toasts.at(-1)).toMatchObject({
      action: { label: 'Reload' },
      title: 'tvseri.es has been updated. Reload to save this.',
      tone: 'error',
    });
  });

  it('signed out: asks to sign in and changes nothing', () => {
    const signedOut = setup({ signedIn: false });
    signedOut.commands.toggleEpisode(SERIES, {
      episodeNumber: 5,
      seasonNumber: 3,
    });
    expect(signedOut.promptSignIn).toHaveBeenCalled();
    expect(signedOut.view().watched.S03E05).toBeUndefined();
    expect(signedOut.actions.markEpisodes).not.toHaveBeenCalled();
  });
});

describe('toggleScope', () => {
  it('a season marks the open episodes and leaves the skipped ones skipped, with release dates offered', async () => {
    const t = setup();
    t.commands.toggleScope(SERIES, 3);
    expect(t.toasts.at(-1)?.title).toBe('Marked Season 3 · Just now');
    expect(t.toasts.at(-1)?.secondaryAction?.label).toBe('Use release dates');
    expect(Object.keys(t.view().watched)).toHaveLength(9);
    expect(t.view().watched.S03E02).toBeUndefined();
    await flush();
    expect(t.actions.markScope).toHaveBeenCalledWith({
      seasonNumber: 3,
      seriesId: SERIES,
      when: { kind: 'now' },
    });
    expect(t.view().skipped).toEqual(['S03E02']);
    expect(t.view().watched.S03E02).toBeUndefined();
  });

  it('the hero eye on a show not finished marks what is open and leaves skips skipped', async () => {
    const t = setup();
    t.commands.toggleScope(SERIES);
    expect(t.toasts.at(-1)?.title).toBe('Marked the whole series · Just now');
    await flush();
    expect(Object.keys(t.view().watched)).toHaveLength(13);
    expect(t.view().skipped).toEqual(['S03E02']);
  });

  it('settles with what the server saved, not its own guess', async () => {
    const t = setup();
    // the server holds S03E10 back (not aired by its clock)
    t.actions.markScope.mockImplementationOnce(() =>
      ok({
        watched: [3, 4, 5, 6, 7, 8, 9].map((episodeNumber) => ({
          episodeNumber,
          runtime: 30,
          seasonNumber: 3,
          watchedAt: NOW,
        })),
      }),
    );
    t.commands.toggleScope(SERIES, 3);
    await flush();
    expect(t.view().watched.S03E10).toBeUndefined();
    expect(t.view().watched.S03E05).toEqual({ runtime: 30, watchedAt: NOW });
    expect(t.view().watched.S03E01).toEqual({ runtime: 0, watchedAt: 1000 });
  });

  it('a complete season is unmarked; Undo restores exact dates', async () => {
    const t = setup();
    t.commands.toggleScope(SERIES, 1);
    await flush();
    t.commands.toggleScope(SERIES, 1);
    expect(t.toasts.at(-1)?.title).toBe('Season 1 unmarked');
    await flush();
    t.toasts.at(-1)?.action?.onClick();
    expect(Object.keys(t.view().watched)).toContain('S01E04');
  });
  it.each([
    // every aired episode of S3 but S03E02, which is skipped
    ['a season', 3, [], 'Season 3 unmarked'],
    ['the whole show', undefined, [1, 2, 3, 4], 'The whole series unmarked'],
  ] as const)(
    '%s done through skips: the eye unmarks it, its skips stay skips',
    async (_scope, seasonNumber, season1, title) => {
      const t = setup({
        watched: [
          ...season1.map((episodeNumber) => ({
            episodeNumber,
            seasonNumber: 1,
            watchedAt: 1000,
          })),
          ...[1, 3, 4, 5, 6, 7, 8, 9, 10].map((episodeNumber) => ({
            episodeNumber,
            seasonNumber: 3,
            watchedAt: 1000,
          })),
        ],
      });
      t.commands.toggleScope(SERIES, seasonNumber);
      expect(t.toasts.at(-1)?.title).toBe(title);
      expect(t.view().watched).toEqual({});
      expect(t.view().skipped).toEqual(['S03E02']);
      await flush();
      expect(t.actions.markScope).not.toHaveBeenCalled();
      expect(t.actions.unmarkScope).toHaveBeenCalledWith({
        seasonNumber,
        seriesId: SERIES,
      });
    },
  );

  it('never unmarks a scope it knows no aired episodes for', async () => {
    // a show before its premiere with a watched special, and a season the
    // store doesn't know: "Mark the whole show" must not clear history
    const t = setup({
      seasons: [
        { airedEpisodeCount: 1, episodeCount: 1, seasonNumber: 0 },
        { airedEpisodeCount: 0, episodeCount: 8, seasonNumber: 1 },
      ],
      watched: [{ episodeNumber: 1, seasonNumber: 0, watchedAt: 1000 }],
    });
    t.commands.toggleScope(SERIES);
    t.commands.toggleScope(SERIES, 1);
    t.commands.toggleScope(SERIES, 7);
    await flush();
    expect(t.actions.unmarkScope).not.toHaveBeenCalled();
    expect(t.actions.markScope).not.toHaveBeenCalled();
    expect(t.view().watched.S00E01).toBeDefined();
    expect(t.toasts).toHaveLength(0);
  });
});

describe('every mark toast: Undo, and Use release dates only for a bulk mark', () => {
  const shapeOf = (toast: ToastInput | undefined) => ({
    action: toast?.action?.label,
    secondary: toast?.secondaryAction?.label,
    title: toast?.title,
  });

  it('I’m up to: names the run and what it unmarked, offers release dates for the same episodes', async () => {
    const t = setup({
      watched: [
        { episodeNumber: 1, seasonNumber: 3, watchedAt: 1000 },
        { episodeNumber: 8, seasonNumber: 3, watchedAt: 1000 },
      ],
    });
    t.commands.markUpTo(
      SERIES,
      { episodeNumber: 4, seasonNumber: 3 },
      {
        kind: 'now',
      },
    );
    expect(shapeOf(t.toasts.at(-1))).toMatchSnapshot();
    await flush();
    t.toasts.at(-1)?.secondaryAction?.onClick();
    await flush();
    expect(t.actions.markEpisodes).toHaveBeenLastCalledWith(
      expect.objectContaining({
        episodes: expect.arrayContaining([
          expect.objectContaining({
            episodeNumber: 4,
            seasonNumber: 3,
            when: expect.objectContaining({ kind: 'release' }),
          }),
        ]),
      }),
    );
  });

  it('Finished it all: no date, release dates offered for the whole show', () => {
    const t = setup();
    t.commands.answerFirstTracking(SERIES, 'finished');
    expect(shapeOf(t.toasts.at(-1))).toMatchSnapshot();
  });

  it('a picker answer for a set, and the same set from its own release-dates press', () => {
    const t = setup();
    const refs = [
      { episodeNumber: 5, seasonNumber: 3 },
      { episodeNumber: 6, seasonNumber: 3 },
    ];
    t.commands.markEpisodes(SERIES, refs, { kind: 'now' }, 'S03E05–S03E06');
    expect(shapeOf(t.toasts.at(-1))).toMatchSnapshot();
    t.toasts.at(-1)?.secondaryAction?.onClick();
    expect(shapeOf(t.toasts.at(-1))).toMatchSnapshot();
  });
});

describe('mark-only commands (Home’s Seen it, Continue watching)', () => {
  const complete = Array.from({ length: 4 }, (_, index) => ({
    episodeNumber: index + 1,
    seasonNumber: 1,
    watchedAt: 1000,
  }));

  it('markSeen marks what is open with no date and names the show', async () => {
    const t = setup();
    t.commands.markSeen(SERIES, 'The Bear');
    expect(t.toasts.at(-1)?.title).toBe('Marked The Bear as seen');
    expect(t.toasts.at(-1)?.secondaryAction).toBeUndefined();
    // optimistic, and none of it dated: out of this year's stats and history
    const added = Object.entries(t.view().watched).filter(
      ([code]) => code !== 'S03E01',
    );
    // the skipped S03E02 stays skipped
    expect(added).toHaveLength(12);
    expect(added.every(([, record]) => record.dateUnknown)).toBe(true);
    await flush();
    expect(t.actions.markScope).toHaveBeenCalledWith({
      seriesId: SERIES,
      when: { kind: 'unknown' },
    });
  });

  it('markSeen keeps the dates already there', async () => {
    const t = setup();
    t.commands.markSeen(SERIES, 'The Bear');
    await flush();
    expect(t.view().watched.S03E01).toMatchObject({ watchedAt: 1000 });
    expect(t.view().watched.S03E01?.dateUnknown).toBeFalsy();
  });

  it('markSeen’s Undo removes exactly what it added', async () => {
    const t = setup();
    t.commands.markSeen(SERIES, 'The Bear');
    await flush();
    t.toasts.at(-1)?.action?.onClick?.();
    await flush();
    expect(Object.keys(t.view().watched)).toEqual(['S03E01']);
    type Unmark = Readonly<{
      episodes: ReadonlyArray<{ episodeNumber: number; seasonNumber: number }>;
    }>;
    const calls = t.actions.unmarkEpisodes.mock.calls as unknown as Array<
      [Unmark]
    >;
    const unmarked = calls.flatMap(([input]) => input.episodes);
    expect(unmarked).toHaveLength(12);
    expect(unmarked).not.toContainEqual({ episodeNumber: 1, seasonNumber: 3 });
  });

  it('markSeen never unmarks a complete show, however often it is clicked: it says the show is already seen', async () => {
    const t = setup({
      seasons: [{ airedEpisodeCount: 4, episodeCount: 4, seasonNumber: 1 }],
      watched: complete,
    });
    t.commands.markSeen(SERIES, 'The Bear');
    t.commands.markSeen(SERIES, 'The Bear');
    await flush();
    expect(t.actions.unmarkScope).not.toHaveBeenCalled();
    expect(t.actions.markScope).not.toHaveBeenCalled();
    expect(Object.keys(t.view().watched)).toHaveLength(4);
    expect(t.toasts.map((toast) => toast.title)).toEqual([
      'You’ve already seen this series',
      'You’ve already seen this series',
    ]);
  });

  it('on a show with every aired episode skipped and nothing watched, Seen it and the eyes write nothing and say so', async () => {
    const t = setup({
      seasons: [{ airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 }],
      skipped: ['S01E01', 'S01E02'],
      watched: [],
    });
    t.commands.markSeen(SERIES, 'The Bear');
    t.commands.toggleScope(SERIES);
    t.commands.toggleScope(SERIES, 1);
    await flush();
    expect(t.actions.markScope).not.toHaveBeenCalled();
    expect(t.actions.unmarkScope).not.toHaveBeenCalled();
    expect(t.view().watched).toEqual({});
    expect(t.toasts.map((toast) => toast.title)).toEqual([
      'Everything aired is skipped',
      'Everything aired is skipped',
      'Everything aired in Season 1 is skipped',
    ]);
  });

  it('a second Seen it click right after the first leaves the marks', async () => {
    const t = setup();
    t.commands.markSeen(SERIES, 'The Bear');
    t.commands.markSeen(SERIES, 'The Bear');
    await flush();
    expect(t.actions.markScope).toHaveBeenCalledTimes(1);
    expect(t.actions.unmarkScope).not.toHaveBeenCalled();
  });

  it('signed out, asks to sign in and writes nothing', async () => {
    const t = setup({ signedIn: false });
    t.commands.markSeen(SERIES, 'The Bear');
    await flush();
    expect(t.promptSignIn).toHaveBeenCalledTimes(1);
    expect(t.actions.markScope).not.toHaveBeenCalled();
    expect(t.actions.markEpisodes).not.toHaveBeenCalled();
  });
});

describe('paintRun', () => {
  it('marks only the open ones of a run, with one toast and no release dates', async () => {
    const t = setup();
    t.commands.paintRun(
      SERIES,
      [1, 2, 3].map((episodeNumber) => ({ episodeNumber, seasonNumber: 3 })),
      'mark',
    );
    expect(t.toasts.at(-1)).toMatchObject({
      action: { label: 'Undo' },
      title: 'Marked S03E01–S03E03 · Just now · incl. 1 skipped',
    });
    expect(t.toasts.at(-1)?.secondaryAction).toBeUndefined();
    await flush();
    // S03E01 is already watched: its date is never touched
    expect(t.actions.markEpisodes).toHaveBeenCalledExactlyOnceWith({
      episodes: [
        { episodeNumber: 2, seasonNumber: 3, when: { kind: 'now' } },
        { episodeNumber: 3, seasonNumber: 3, when: { kind: 'now' } },
      ],
      seriesId: SERIES,
    });
    expect(t.view().watched.S03E01?.watchedAt).toBe(1000);
  });

  it('an unmark run reads Unmarked S03E01–S03E02', () => {
    const t = setup();
    t.commands.paintRun(
      SERIES,
      [1, 2].map((episodeNumber) => ({ episodeNumber, seasonNumber: 3 })),
      'unmark',
    );
    expect(t.toasts.at(-1)?.title).toBe('Unmarked S03E01–S03E02');
    expect(t.view().watched.S03E01).toBeUndefined();
  });
});

describe('setWhen (the picker)', () => {
  it('I don’t remember marks without a date', () => {
    const t = setup();
    t.commands.setWhen(
      SERIES,
      [{ episodeNumber: 5, seasonNumber: 3 }],
      { kind: 'unknown' },
      'S03E05 Children',
    );
    expect(t.view().watched.S03E05?.dateUnknown).toBe(true);
    expect(t.toasts.at(-1)?.title).toBe(
      'Marked S03E05 Children · I don’t remember when',
    );
  });

  it('Skipped unmarks a watched episode and flags it', async () => {
    const t = setup();
    t.commands.setWhen(
      SERIES,
      [{ episodeNumber: 1, seasonNumber: 3 }],
      { kind: 'skip' },
      'S03E01 Tomorrow',
    );
    expect(t.view().watched.S03E01).toBeUndefined();
    expect(t.view().skipped).toContain('S03E01');
    expect(t.toasts.at(-1)?.title).toBe('S03E01 Tomorrow skipped');
    await flush();
    expect(t.actions.updateSeriesPrefs).toHaveBeenCalledWith(SERIES, {
      skip: ['S03E01'],
    });
  });

  it('a skip the API refuses (an episode TMDB doesn’t list) is undone in the tab', async () => {
    const t = setup();
    t.actions.updateSeriesPrefs.mockImplementationOnce(() =>
      ok({
        firstTrackingAnsweredAt: null,
        neverAskBefore: false,
        paused: null,
        pausedAt: null,
        skipped: ['S03E02'],
      }),
    );
    t.commands.setWhen(
      SERIES,
      [
        { episodeNumber: 4, seasonNumber: 3 },
        { episodeNumber: 5, seasonNumber: 3 },
      ],
      { kind: 'skip' },
      'S03E04–S03E05',
    );
    expect(t.view().skipped).toContain('S03E04');
    await flush();
    expect(t.view().skipped).toEqual(['S03E02']);
  });

  it('Not watched on a skipped episode says it is no longer skipped', async () => {
    const t = setup();
    const ref = [{ episodeNumber: 1, seasonNumber: 3 }];
    t.commands.setWhen(SERIES, ref, { kind: 'skip' }, 'S03E01 Tomorrow');
    await flush();
    t.commands.setWhen(SERIES, ref, { kind: 'unmark' }, 'S03E01 Tomorrow');
    expect(t.view().skipped).not.toContain('S03E01');
    expect(t.toasts.at(-1)?.title).toBe('S03E01 Tomorrow no longer skipped');
    await flush();
    expect(t.actions.updateSeriesPrefs).toHaveBeenLastCalledWith(SERIES, {
      unskip: ['S03E01'],
    });
  });
});

describe('setWhen on episodes with nothing to change', () => {
  it('Not watched on an episode with no mark writes nothing and says nothing', async () => {
    const t = setup();
    t.commands.setWhen(
      SERIES,
      [{ episodeNumber: 5, seasonNumber: 3 }],
      { kind: 'unmark' },
      'S03E05',
    );
    await flush();
    expect(t.toasts).toHaveLength(0);
    expect(t.actions.unmarkEpisodes).not.toHaveBeenCalled();
    expect(t.actions.updateSeriesPrefs).not.toHaveBeenCalled();
  });
});

describe('toggleList', () => {
  it('never saves a started show to the watchlist, and says why', async () => {
    const t = setup();
    t.commands.toggleList(SERIES, 'watchlist');
    await flush();
    expect(t.actions.setInList).not.toHaveBeenCalled();
    expect(t.toasts.at(-1)?.title).toBe('You’ve already started this series');
    expect(t.view().status?.isWatchlisted).toBe(false);
  });

  it('announces a save with Undo when given the title', async () => {
    const t = setup({ watched: [] });
    t.commands.toggleList(SERIES, 'watchlist', 'The Bear');
    await flush();
    expect(t.actions.setInList).toHaveBeenLastCalledWith({
      list: 'watchlist',
      seriesId: SERIES,
      value: true,
    });
    const toast = t.toasts.at(-1);
    expect(toast?.title).toBe('Added The Bear to your watchlist');
    toast?.action?.onClick();
    await flush();
    expect(t.actions.setInList).toHaveBeenLastCalledWith({
      list: 'watchlist',
      seriesId: SERIES,
      value: false,
    });
  });

  it('says a finished show is already seen', async () => {
    const t = setup();
    t.store.getState().setLibrary({
      ids: { favorites: [], inProgress: [], watched: [SERIES], watchlist: [] },
      status: 'ready',
    });
    t.commands.toggleList(SERIES, 'watchlist');
    await flush();
    expect(t.actions.setInList).not.toHaveBeenCalled();
    expect(t.toasts.at(-1)?.title).toBe('You’ve already seen this series');
  });

  it('saves a show nothing of which is watched', async () => {
    const t = setup({ watched: [] });
    t.commands.toggleList(SERIES, 'watchlist');
    await flush();
    expect(t.actions.setInList).toHaveBeenCalledWith({
      list: 'watchlist',
      seriesId: SERIES,
      value: true,
    });
  });

  it('flips the heart optimistically', async () => {
    const t = setup();
    t.commands.toggleList(SERIES, 'favorites');
    expect(t.view().status?.isFavorited).toBe(true);
    await flush();
    expect(t.actions.setInList).toHaveBeenCalledWith({
      list: 'favorites',
      seriesId: SERIES,
      value: true,
    });
  });
});

describe('setNeverAskBefore', () => {
  it('turns the question off with an Undo toast, and back on quietly', async () => {
    const t = setup();
    t.commands.setNeverAskBefore(SERIES, 'The Bear');
    expect(t.view().prefs?.neverAskBefore).toBe(true);
    expect(t.toasts.at(-1)?.title).toBe('Won’t ask again for The Bear');
    await flush();
    expect(t.actions.updateSeriesPrefs).toHaveBeenCalledWith(SERIES, {
      neverAskBefore: true,
    });
    const count = t.toasts.length;
    t.commands.setNeverAskBefore(SERIES, 'The Bear', false);
    expect(t.view().prefs?.neverAskBefore).toBe(false);
    expect(t.toasts).toHaveLength(count);
    await flush();
    expect(t.actions.updateSeriesPrefs).toHaveBeenLastCalledWith(SERIES, {
      neverAskBefore: false,
    });
  });
});

describe('setWait: Wait for the full season', () => {
  const BINGE = { count: 10, date: '2026-12-18', season: 3 };

  it('waits at once, with a toast that says when it is back and Undo', async () => {
    const t = setup();
    t.commands.setWait(SERIES, 'Tulsa King', BINGE, true);
    expect(t.view().prefs?.waitSeason).toMatchObject({
      season: 3,
      until: '2026-12-18',
    });
    await flush();
    expect(t.actions.updateSeriesPrefs).toHaveBeenCalledWith(SERIES, {
      waitSeason: 3,
    });
    const toast = t.toasts.at(-1);
    expect(toast?.title).toBe('Tulsa King waits for all 10 · Back Fri Dec 18');
    toast?.action?.onClick();
    expect(t.view().prefs?.waitSeason).toBeNull();
    await flush();
    expect(t.actions.updateSeriesPrefs).toHaveBeenLastCalledWith(SERIES, {
      waitSeason: null,
    });
  });

  it('stops waiting quietly (B again)', async () => {
    const t = setup();
    t.commands.setWait(SERIES, 'Tulsa King', BINGE, true);
    await flush();
    const count = t.toasts.length;
    t.commands.setWait(SERIES, 'Tulsa King', BINGE, false);
    expect(t.view().prefs?.waitSeason).toBeNull();
    expect(t.toasts).toHaveLength(count);
  });

  it('says it comes back when the last one airs, with no date yet', async () => {
    const t = setup();
    t.commands.setWait(SERIES, 'The Pitt', { ...BINGE, date: null }, true);
    await flush();
    expect(t.toasts.at(-1)?.title).toBe(
      'The Pitt waits for all 10 · Back when the last one airs',
    );
  });

  it('a new watch of the season ends the wait, as the API does; undone if nothing saved', async () => {
    let clock = NOW;
    const t = setup({ now: () => (clock += 1000) });
    t.commands.setWait(SERIES, 'Tulsa King', BINGE, true);
    await flush();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 4, seasonNumber: 3 });
    expect(t.view().prefs?.waitSeason).toBeNull();
    await flush();
    expect(t.view().prefs?.waitSeason).toBeNull();

    t.commands.setWait(SERIES, 'Tulsa King', BINGE, true);
    await flush();
    t.actions.markEpisodes.mockImplementationOnce(
      () => Promise.resolve({ error: 'failed', ok: false }) as never,
    );
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    await flush();
    expect(t.view().prefs?.waitSeason).toMatchObject({ season: 3 });
  });

  it('Undo of the mark that ended it puts the wait back', async () => {
    let clock = NOW;
    const t = setup({ now: () => (clock += 1000) });
    t.commands.setWait(SERIES, 'Tulsa King', BINGE, true);
    await flush();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 4, seasonNumber: 3 });
    await flush();
    expect(t.view().prefs?.waitSeason).toBeNull();
    t.toasts.at(-1)?.action?.onClick();
    expect(t.view().prefs?.waitSeason).toMatchObject({ season: 3 });
    await flush();
    expect(t.actions.updateSeriesPrefs).toHaveBeenLastCalledWith(SERIES, {
      waitSeason: 3,
    });
  });

  it('a watch of another season leaves it', async () => {
    const t = setup();
    t.commands.setWait(SERIES, 'Tulsa King', BINGE, true);
    await flush();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 1 });
    await flush();
    expect(t.view().prefs?.waitSeason).toMatchObject({ season: 3 });
  });

  it('un-latches when the write fails', async () => {
    const t = setup();
    t.actions.updateSeriesPrefs.mockImplementationOnce(
      () => Promise.resolve({ error: 'failed', ok: false }) as never,
    );
    t.commands.setWait(SERIES, 'Tulsa King', BINGE, true);
    await flush();
    expect(t.view().prefs?.waitSeason ?? null).toBeNull();
    expect(t.toasts.at(-1)?.tone).toBe('error');
  });
});

describe('a write that fails part-way', () => {
  it('keeps what the server saved, rolls back the rest and says so', async () => {
    const t = setup();
    t.actions.markScope.mockImplementationOnce(
      () =>
        Promise.resolve({
          at: 5_000,
          error: 'failed',
          ok: false,
          partial: {
            watched: [
              {
                episodeNumber: 1,
                runtime: 30,
                seasonNumber: 1,
                watchedAt: NOW,
              },
              {
                episodeNumber: 2,
                runtime: 30,
                seasonNumber: 1,
                watchedAt: NOW,
              },
            ],
          },
        }) as never,
    );
    t.commands.toggleScope(SERIES);
    await flush();
    expect(Object.keys(t.view().watched).sort()).toEqual([
      'S01E01',
      'S01E02',
      'S03E01',
    ]);
    expect(t.toasts.at(-1)).toMatchObject({
      action: { label: 'Try again' },
      title: 'Saved part of it. The rest is back as it was.',
      tone: 'error',
    });
  });

  it('"Finished it all" keeps the answer when the mark fails', async () => {
    const t = setup();
    t.actions.markScope.mockImplementationOnce(
      () => Promise.resolve({ error: 'failed', ok: false }) as never,
    );
    t.commands.answerFirstTracking(SERIES, 'finished');
    await flush();
    await flush();
    expect(t.view().prefs?.firstTrackingAnsweredAt).toBe(NOW);
    expect(Object.keys(t.view().watched)).toEqual(['S03E01']);
  });
});

/** S03E01 and S03E08 watched; "I'm up to S03E04" */
const laterWatched = () =>
  setup({
    watched: [
      { episodeNumber: 1, seasonNumber: 3, watchedAt: 1000 },
      { episodeNumber: 8, seasonNumber: 3, watchedAt: 1000 },
    ],
  });
const pressUpTo = (t: ReturnType<typeof setup>) =>
  t.commands.markUpTo(
    SERIES,
    { episodeNumber: 4, seasonNumber: 3 },
    { kind: 'now' },
  );

describe('I’m up to when the mark fails', () => {
  it('leaves the later episodes watched: no unmark without the mark', async () => {
    const t = laterWatched();
    t.actions.markEpisodes.mockImplementationOnce(
      () => Promise.resolve({ error: 'failed', ok: false }) as never,
    );
    pressUpTo(t);
    await flush();
    expect(t.actions.unmarkEpisodes).not.toHaveBeenCalled();
    expect(Object.keys(t.view().watched).sort()).toEqual(['S03E01', 'S03E08']);
  });

  it('a mark saved in part keeps what it saved and still unmarks nothing', async () => {
    const t = laterWatched();
    t.actions.markEpisodes.mockImplementationOnce(
      () =>
        Promise.resolve({
          error: 'failed',
          ok: false,
          partial: {
            watched: [
              {
                episodeNumber: 4,
                runtime: 30,
                seasonNumber: 3,
                watchedAt: NOW,
              },
            ],
          },
        }) as never,
    );
    pressUpTo(t);
    await flush();
    expect(t.actions.unmarkEpisodes).not.toHaveBeenCalled();
    expect(Object.keys(t.view().watched).sort()).toEqual([
      'S03E01',
      'S03E04',
      'S03E08',
    ]);
  });

  it('Try again redoes the mark and then the unmark', async () => {
    const t = laterWatched();
    t.actions.markEpisodes.mockImplementationOnce(
      () => Promise.resolve({ error: 'failed', ok: false }) as never,
    );
    pressUpTo(t);
    await flush();
    t.toasts.at(-1)?.action?.onClick();
    await flush();
    expect(t.actions.unmarkEpisodes).toHaveBeenCalledWith({
      episodes: [{ episodeNumber: 8, seasonNumber: 3 }],
      seriesId: SERIES,
    });
    expect(t.view().watched.S03E04).toBeDefined();
    expect(t.view().watched.S03E08).toBeUndefined();
  });
});

describe('I’m up to across seasons', () => {
  const now = (seasonNumber: number, episodeNumber: number) => ({
    episodeNumber,
    seasonNumber,
    when: { kind: 'now' },
  });

  it('marks every open episode up to it, earlier seasons too, skipped ones left skipped, then unmarks the later ones', async () => {
    const t = laterWatched();
    pressUpTo(t);
    await flush();
    expect(t.actions.markEpisodes).toHaveBeenCalledExactlyOnceWith({
      episodes: [
        now(1, 1),
        now(1, 2),
        now(1, 3),
        now(1, 4),
        now(3, 3),
        now(3, 4),
      ],
      seriesId: SERIES,
    });
    expect(t.actions.unmarkEpisodes).toHaveBeenCalledExactlyOnceWith({
      episodes: [{ episodeNumber: 8, seasonNumber: 3 }],
      seriesId: SERIES,
    });
    expect(Object.keys(t.view().watched).sort()).toEqual([
      'S01E01',
      'S01E02',
      'S01E03',
      'S01E04',
      'S03E01',
      'S03E03',
      'S03E04',
    ]);
    expect(t.view().skipped).toEqual(['S03E02']);
  });

  it('Undo brings the later episode back with its date; the skip never left', async () => {
    const t = laterWatched();
    pressUpTo(t);
    const undo = t.toasts.at(-1)?.action;
    await flush();
    undo?.onClick();
    expect(Object.keys(t.view().watched).sort()).toEqual(['S03E01', 'S03E08']);
    expect(t.view().watched.S03E08?.watchedAt).toBe(1000);
    expect(t.view().skipped).toEqual(['S03E02']);
    await flush();
    expect(t.actions.markEpisodes).toHaveBeenLastCalledWith({
      episodes: [
        {
          episodeNumber: 8,
          seasonNumber: 3,
          when: { kind: 'restore', watchedAt: 1000 },
        },
      ],
      seriesId: SERIES,
    });
    expect(t.actions.updateSeriesPrefs).not.toHaveBeenCalled();
  });

  it('the mark saved but the unmark failed: both stay as the server has them, and it says part saved', async () => {
    const t = laterWatched();
    t.actions.unmarkEpisodes.mockImplementationOnce(failed);
    pressUpTo(t);
    await flush();
    expect(t.view().watched.S03E04).toBeDefined();
    expect(t.view().watched.S03E08).toBeDefined();
    expect(t.toasts.at(-1)).toMatchObject({
      action: { label: 'Try again' },
      title: 'Saved part of it. The rest is back as it was.',
      tone: 'error',
    });
  });
});

describe('a mark too big for one request that fails part-way', () => {
  const COUNT = MAX_EPISODES_PER_MARK_ACTION + 1;

  it('keeps the request that saved, rolls back the rest, and Try again finishes it', async () => {
    const t = setup({
      seasons: [
        { airedEpisodeCount: COUNT, episodeCount: COUNT, seasonNumber: 1 },
      ],
      watched: [],
    });
    const real = t.actions.markEpisodes.getMockImplementation();
    t.actions.markEpisodes
      .mockImplementationOnce((input) => real!(input))
      .mockImplementationOnce(failed);
    const refs = Array.from({ length: COUNT }, (_, index) => ({
      episodeNumber: index + 1,
      seasonNumber: 1,
    }));
    t.commands.markEpisodes(SERIES, refs, { kind: 'now' }, 'Season 1');
    expect(Object.keys(t.view().watched)).toHaveLength(COUNT);
    await flush();
    expect(t.actions.markEpisodes).toHaveBeenCalledTimes(2);
    expect(Object.keys(t.view().watched)).toHaveLength(COUNT - 1);
    expect(t.view().watched[`S01E${COUNT}`]).toBeUndefined();
    const retry = t.toasts.at(-1);
    expect(retry?.title).toBe('Saved part of it. The rest is back as it was.');
    retry?.action?.onClick();
    await flush();
    expect(Object.keys(t.view().watched)).toHaveLength(COUNT);
  });
});

describe('Undo after a failure or before the answer', () => {
  it('Undo of a mark that saved only part takes back exactly what was saved', async () => {
    const t = setup();
    t.actions.markScope.mockImplementationOnce(
      () =>
        Promise.resolve({
          error: 'failed',
          ok: false,
          partial: {
            watched: [
              {
                episodeNumber: 3,
                runtime: 30,
                seasonNumber: 3,
                watchedAt: NOW,
              },
            ],
          },
        }) as never,
    );
    t.commands.toggleScope(SERIES, 3);
    const undo = t.toasts.at(-1)?.action;
    await flush();
    expect(Object.keys(t.view().watched).sort()).toEqual(['S03E01', 'S03E03']);
    undo?.onClick();
    await flush();
    expect(t.actions.unmarkEpisodes).toHaveBeenCalledExactlyOnceWith({
      episodes: [{ episodeNumber: 3, seasonNumber: 3 }],
      seriesId: SERIES,
    });
    expect(Object.keys(t.view().watched)).toEqual(['S03E01']);
    expect(t.view().skipped).toEqual(['S03E02']);
  });

  it('Undo before the mark answered: the unmark goes after the mark, and the episode ends unwatched', async () => {
    const t = setup();
    const order: string[] = [];
    let release: () => void = () => {};
    t.actions.markEpisodes.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => {
            order.push('mark');
            resolve({
              data: {
                watched: [
                  {
                    episodeNumber: 5,
                    runtime: 30,
                    seasonNumber: 3,
                    watchedAt: NOW,
                  },
                ],
              },
              ok: true,
            });
          };
        }) as never,
    );
    t.actions.unmarkEpisodes.mockImplementationOnce(() => {
      order.push('unmark');
      return Promise.resolve({ data: undefined, ok: true }) as never;
    });
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    t.toasts.at(-1)?.action?.onClick();
    expect(t.view().watched.S03E05).toBeUndefined();
    await flush();
    expect(order).toEqual([]);
    release();
    await flush();
    await flush();
    expect(order).toEqual(['mark', 'unmark']);
    expect(t.view().watched.S03E05).toBeUndefined();
  });

  it('a new date keeps the runtime, and Undo sends the old date back', async () => {
    const t = setup({
      watched: [
        { episodeNumber: 1, runtime: 25, seasonNumber: 3, watchedAt: 1000 },
      ],
    });
    const day = new Date(2026, 0, 5);
    t.commands.setWhen(
      SERIES,
      [{ episodeNumber: 1, seasonNumber: 3 }],
      { day, kind: 'day' },
      'S03E01',
    );
    // 21:00 on the picked day
    const evening = new Date(2026, 0, 5, 21).getTime();
    expect(t.view().watched.S03E01).toEqual({
      runtime: 25,
      watchedAt: evening,
    });
    const undo = t.toasts.at(-1)?.action;
    await flush();
    undo?.onClick();
    expect(t.view().watched.S03E01).toEqual({ runtime: 25, watchedAt: 1000 });
    await flush();
    expect(t.actions.markEpisodes).toHaveBeenLastCalledWith({
      episodes: [
        {
          episodeNumber: 1,
          seasonNumber: 3,
          // its minutes too: TMDB may no longer list the episode
          when: { kind: 'restore', runtime: 25, watchedAt: 1000 },
        },
      ],
      seriesId: SERIES,
    });
  });
});

describe('a write that throws or finds the session gone', () => {
  it('a throw rolls back with the error toast, and the next write to the show still goes out', async () => {
    const t = setup();
    t.actions.markEpisodes.mockImplementationOnce(() =>
      Promise.reject(new Error('Failed to fetch')),
    );
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    await flush();
    expect(t.view().watched.S03E05).toBeUndefined();
    expect(t.toasts.at(-1)?.tone).toBe('error');
    t.commands.toggleEpisode(SERIES, { episodeNumber: 6, seasonNumber: 3 });
    await flush();
    expect(t.actions.markEpisodes).toHaveBeenCalledTimes(2);
    expect(t.view().watched.S03E06).toEqual({ runtime: 30, watchedAt: NOW });
  });

  it('a session that ended asks to sign in instead of the error toast', async () => {
    const t = setup();
    t.actions.markEpisodes.mockImplementationOnce(
      () => Promise.resolve({ error: 'unauthenticated', ok: false }) as never,
    );
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    await flush();
    expect(t.view().watched.S03E05).toBeUndefined();
    expect(t.promptSignIn).toHaveBeenCalledTimes(1);
    expect(t.toasts.some((toast) => toast.tone === 'error')).toBe(false);
  });

  it('another show never waits for this one’s write', async () => {
    const OTHER = 990006;
    const t = setup();
    t.actions.markEpisodes.mockImplementationOnce(
      () => new Promise(() => {}) as never,
    );
    t.store.getState().seed(
      {
        over: false,
        seasons: [{ airedEpisodeCount: 3, episodeCount: 3, seasonNumber: 1 }],
        seriesId: OTHER,
      },
      'other',
    );
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    t.commands.toggleEpisode(OTHER, { episodeNumber: 1, seasonNumber: 1 });
    await flush();
    expect(t.store.getState().series[OTHER]?.view.watched.S01E01).toEqual({
      runtime: 30,
      watchedAt: NOW,
    });
  });
});

describe('the library lists follow a mark', () => {
  const ids = (inProgress: number[], watched: number[]) => ({
    favorites: [],
    inProgress,
    watched,
    watchlist: [],
  });

  it('the last open episode moves a series that is over to Finished, and its unmark moves it back', async () => {
    const t = setup({
      over: true,
      seasons: [{ airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 }],
      watched: [{ episodeNumber: 1, seasonNumber: 1, watchedAt: 1000 }],
    });
    t.store.getState().setLibrary({ ids: ids([SERIES], []), status: 'ready' });
    const last = { episodeNumber: 2, seasonNumber: 1 };
    t.commands.toggleEpisode(SERIES, last);
    await flush();
    expect(t.store.getState().library).toEqual({
      ids: ids([], [SERIES]),
      status: 'ready',
    });
    t.commands.toggleEpisode(SERIES, last);
    await flush();
    expect(t.store.getState().library).toEqual({
      ids: ids([SERIES], []),
      status: 'ready',
    });
  });

  it('the last open episode of a series still running moves it to Up to date, and its unmark moves it back', async () => {
    const t = setup({
      seasons: [{ airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 }],
      watched: [{ episodeNumber: 1, seasonNumber: 1, watchedAt: 1000 }],
    });
    t.store.getState().setLibrary({ ids: ids([SERIES], []), status: 'ready' });
    const last = { episodeNumber: 2, seasonNumber: 1 };
    t.commands.toggleEpisode(SERIES, last);
    await flush();
    expect(t.store.getState().library).toEqual({
      ids: { ...ids([], [SERIES]), upToDate: [SERIES] },
      status: 'ready',
    });
    t.commands.toggleEpisode(SERIES, last);
    await flush();
    expect(t.store.getState().library).toEqual({
      ids: { ...ids([SERIES], []), upToDate: [] },
      status: 'ready',
    });
  });

  it('a failed mark that saved part of it still starts the show', async () => {
    const t = setup({ watched: [] });
    t.store.getState().setLibrary({ ids: ids([], []), status: 'ready' });
    t.actions.markScope.mockImplementationOnce(
      () =>
        Promise.resolve({
          error: 'failed',
          ok: false,
          partial: {
            watched: [
              {
                episodeNumber: 1,
                runtime: 30,
                seasonNumber: 1,
                watchedAt: NOW,
              },
            ],
          },
        }) as never,
    );
    t.commands.toggleScope(SERIES, 1);
    await flush();
    expect(t.store.getState().library).toEqual({
      ids: ids([SERIES], []),
      status: 'ready',
    });
  });
});

describe('specials, episodes yet to air and the ones before', () => {
  const withSpecials = () =>
    setup({
      seasons: [
        { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 0 },
        { airedEpisodeCount: 2, episodeCount: 4, seasonNumber: 1 },
      ],
      watched: [],
    });

  it('the whole-show and season marks leave specials and unaired episodes alone', async () => {
    const t = withSpecials();
    t.commands.toggleScope(SERIES);
    expect(Object.keys(t.view().watched).sort()).toEqual(['S01E01', 'S01E02']);
    const season = withSpecials();
    season.commands.toggleScope(SERIES, 1);
    expect(Object.keys(season.view().watched).sort()).toEqual([
      'S01E01',
      'S01E02',
    ]);
  });

  it('the whole-show unmark keeps specials, and its Undo puts back only what it removed', async () => {
    const t = setup({
      seasons: [
        { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 0 },
        { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 },
      ],
      watched: [
        { episodeNumber: 1, seasonNumber: 0, watchedAt: 500 },
        { episodeNumber: 1, seasonNumber: 1, watchedAt: 1000 },
        { episodeNumber: 2, seasonNumber: 1, watchedAt: 2000 },
      ],
    });
    t.commands.toggleScope(SERIES);
    expect(Object.keys(t.view().watched)).toEqual(['S00E01']);
    await flush();
    expect(t.actions.unmarkScope).toHaveBeenCalledWith({
      seasonNumber: undefined,
      seriesId: SERIES,
    });
    t.toasts.at(-1)?.action?.onClick();
    await flush();
    expect(Object.keys(t.view().watched).sort()).toEqual([
      'S00E01',
      'S01E01',
      'S01E02',
    ]);
    expect(t.actions.markEpisodes).toHaveBeenCalledTimes(1);
    expect(t.actions.markEpisodes.mock.calls[0]?.[0].episodes).toEqual([
      {
        episodeNumber: 1,
        seasonNumber: 1,
        when: { kind: 'restore', watchedAt: 1000 },
      },
      {
        episodeNumber: 2,
        seasonNumber: 1,
        when: { kind: 'restore', watchedAt: 2000 },
      },
    ]);
  });

  it('a special marked out of order never offers the ones before', () => {
    const t = withSpecials();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 2, seasonNumber: 0 });
    expect(t.view().watched.S00E02).toBeDefined();
    expect(t.toasts.at(-1)?.secondaryAction).toBeUndefined();
  });

  it('never offers the ones before from the sheet, or after Never for this show', () => {
    const fifth = { episodeNumber: 5, seasonNumber: 3 };
    const sheet = setup();
    sheet.commands.toggleEpisode(SERIES, fifth, { where: 'sheet' });
    expect(sheet.toasts.at(-1)?.title).toBe('Marked S03E05 · Just now');
    expect(sheet.toasts.at(-1)?.secondaryAction).toBeUndefined();
    const never = setup();
    never.commands.setNeverAskBefore(SERIES, 'The Bear');
    never.commands.toggleEpisode(SERIES, fifth);
    expect(never.toasts.at(-1)?.title).toBe('Marked S03E05 · Just now');
    expect(never.toasts.at(-1)?.secondaryAction).toBeUndefined();
  });
});

describe('markNext on a seeded show', () => {
  it('marks Next up at once and answers with it', async () => {
    const t = setup();
    await expect(t.commands.markNext(SERIES)).resolves.toEqual({
      episodeNumber: 1,
      seasonNumber: 1,
    });
    expect(t.view().watched.S01E01).toBeDefined();
    expect(t.actions.markNextEpisode).not.toHaveBeenCalled();
  });

  it('writes nothing when every aired episode is marked', async () => {
    const t = setup({
      seasons: [{ airedEpisodeCount: 1, episodeCount: 2, seasonNumber: 1 }],
      watched: [{ episodeNumber: 1, seasonNumber: 1, watchedAt: 1000 }],
    });
    await expect(t.commands.markNext(SERIES)).resolves.toBeNull();
    await flush();
    expect(t.actions.markEpisodes).not.toHaveBeenCalled();
    expect(t.actions.markNextEpisode).not.toHaveBeenCalled();
  });

  it('signed out: asks to sign in before any toast and marks nothing', async () => {
    const t = setup({ signedIn: false });
    await expect(t.commands.markNext(SERIES)).resolves.toBeNull();
    await flush();
    expect(t.promptSignIn).toHaveBeenCalledTimes(1);
    expect(t.toasts).toEqual([]);
    expect(t.view().watched.S01E01).toBeUndefined();
    expect(t.actions.markEpisodes).not.toHaveBeenCalled();
  });
});

describe('Undo of an unmark puts records back exactly', () => {
  it('sends each record’s date, no-date flag, service, import and source', async () => {
    const importId = '7f9c2c1e-5b8a-4d3e-9f10-2a6b8c4d5e6f';
    const syncTag = `netflix-sync:${importId}`;
    const t = setup({
      watched: [
        {
          episodeNumber: 5,
          seasonNumber: 3,
          watchedAt: Date.UTC(2024, 0, 1),
          watchProviderName: 'Plex',
        },
        {
          dateUnknown: true,
          episodeNumber: 6,
          importId,
          seasonNumber: 3,
          watchedAt: Date.UTC(2024, 0, 2),
        },
        {
          episodeNumber: 7,
          importId: syncTag,
          seasonNumber: 3,
          source: 'netflix-sync',
          watchedAt: Date.UTC(2024, 0, 3),
          watchProviderName: 'Netflix',
        },
      ],
    });
    t.commands.paintRun(
      SERIES,
      [
        { episodeNumber: 5, seasonNumber: 3 },
        { episodeNumber: 6, seasonNumber: 3 },
        { episodeNumber: 7, seasonNumber: 3 },
      ],
      'unmark',
    );
    await flush();
    t.toasts.at(-1)?.action?.onClick();
    await flush();
    expect(t.actions.markEpisodes).toHaveBeenLastCalledWith({
      episodes: [
        {
          episodeNumber: 5,
          seasonNumber: 3,
          when: {
            kind: 'restore',
            provider: 'Plex',
            source: 'plex',
            watchedAt: Date.UTC(2024, 0, 1),
          },
        },
        {
          episodeNumber: 6,
          seasonNumber: 3,
          when: {
            dateUnknown: true,
            importId,
            kind: 'restore',
            source: 'csv',
            watchedAt: Date.UTC(2024, 0, 2),
          },
        },
        {
          episodeNumber: 7,
          seasonNumber: 3,
          when: {
            importId: syncTag,
            kind: 'restore',
            provider: 'Netflix',
            source: 'netflix-sync',
            watchedAt: Date.UTC(2024, 0, 3),
          },
        },
      ],
      seriesId: SERIES,
    });
  });
});

describe('runs for one show never interleave', () => {
  it('a second run waits for the first run’s requests', async () => {
    const t = setup();
    const order: string[] = [];
    let release: () => void = () => {};
    t.actions.markEpisodes.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => {
            order.push('first');
            resolve({ data: { watched: [] }, ok: true });
          };
        }) as never,
    );
    t.actions.unmarkEpisodes.mockImplementationOnce(() => {
      order.push('second');
      return Promise.resolve({ data: undefined, ok: true }) as never;
    });
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 3 });
    await flush();
    expect(order).toEqual([]);
    release();
    await flush();
    await flush();
    expect(order).toEqual(['first', 'second']);
  });
});

describe('a press command resolves when its write settled (the press gate)', () => {
  const holdMark = (t: ReturnType<typeof setup>) => {
    let release: () => void = () => {};
    t.actions.markEpisodes.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ data: { watched: [] }, ok: true });
        }) as never,
    );
    return () => release();
  };

  it.each([
    [
      'toggleEpisode',
      (t: ReturnType<typeof setup>) =>
        t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 }),
    ],
  ])('%s', async (_, press) => {
    const t = setup();
    const release = holdMark(t);
    let settled = false;
    void Promise.resolve(press(t)).then(() => {
      settled = true;
    });
    await flush();
    expect(settled).toBe(false);
    release();
    await flush();
    expect(settled).toBe(true);
  });

  it('toggleScope', async () => {
    const t = setup();
    let release: () => void = () => {};
    t.actions.markScope.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ data: { watched: [] }, ok: true });
        }) as never,
    );
    let settled = false;
    void Promise.resolve(t.commands.toggleScope(SERIES, 3)).then(() => {
      settled = true;
    });
    await flush();
    expect(settled).toBe(false);
    release();
    await flush();
    expect(settled).toBe(true);
  });
});

describe('Stopped: a pref, the show stays yours', () => {
  const LIBRARY = {
    favorites: [],
    inProgress: [SERIES],
    watched: [],
    watchlist: [],
  };
  const stopped = (t: ReturnType<typeof setup>) =>
    isStoppedHere(t.store.getState(), SERIES);

  it('stops at once, writes the pref, says where with Undo, which puts the prefs back', async () => {
    const t = setup();
    t.store.getState().setLibrary({ ids: LIBRARY, status: 'ready' });
    const done = t.commands.stop(SERIES, 'The Bear');
    expect(stopped(t)).toBe(true);
    // the Remote reads its place at once: the last watch
    expect(t.view().prefs).toMatchObject({
      paused: 'stop',
      stoppedAt: { at: NOW, code: 'S03E01' },
    });
    await expect(done).resolves.toBe(true);
    expect(t.actions.updateSeriesPrefs).toHaveBeenCalledWith(SERIES, {
      paused: 'stop',
    });
    expect(t.store.getState().library).toEqual({
      ids: { ...LIBRARY, stopped: [SERIES] },
      status: 'ready',
    });
    expect(t.toasts).toEqual([
      expect.objectContaining({ title: 'Stopped The Bear at S03E01' }),
    ]);
    expect(t.toasts[0]).not.toHaveProperty('note');

    t.toasts[0]?.action?.onClick();
    expect(stopped(t)).toBe(false);
    await flush();
    expect(t.actions.updateSeriesPrefs).toHaveBeenLastCalledWith(SERIES, {
      paused: null,
    });
    expect(t.store.getState().library).toMatchObject({
      ids: { stopped: [] },
    });
  });

  it('says once, on the first stop ever, who sees it', async () => {
    const t = setup();
    t.actions.updateSeriesPrefs.mockImplementationOnce(() =>
      ok({ firstStop: true, paused: 'stop', stoppedAt: null }),
    );
    await t.commands.stop(SERIES, 'The Bear');
    expect(t.toasts[0]).toMatchObject({
      note: 'Members see Stopped on your profile.',
      title: 'Stopped The Bear',
    });
  });

  it('Undo puts back the wait the stop ended', async () => {
    const t = setup();
    t.store.getState().correct(SERIES, [
      {
        kind: 'prefs',
        patch: { waitSeason: { at: 1, season: 3, until: '2026-12-18' } },
      },
    ]);
    await t.commands.stop(SERIES, 'The Bear');
    expect(t.view().prefs?.waitSeason).toBeNull();
    t.toasts[0]?.action?.onClick();
    await flush();
    expect(t.actions.updateSeriesPrefs).toHaveBeenLastCalledWith(SERIES, {
      paused: null,
      waitSeason: 3,
    });
  });

  it('Watching again is Keep, at once and quietly; the place stays', async () => {
    const t = setup();
    await t.commands.stop(SERIES, 'The Bear');
    const done = t.commands.resume(SERIES);
    expect(stopped(t)).toBe(false);
    await expect(done).resolves.toBe(true);
    expect(t.actions.updateSeriesPrefs).toHaveBeenLastCalledWith(SERIES, {
      paused: 'keep',
    });
    expect(t.toasts).toHaveLength(1);
  });

  it('works on a show the store hasn’t seeded (a Paused row)', async () => {
    const OTHER = 990009;
    const t = setup();
    await expect(t.commands.stop(OTHER, 'Dark')).resolves.toBe(true);
    expect(t.store.getState().stopped[OTHER]).toBe(true);
    expect(t.toasts.at(-1)?.title).toBe('Stopped Dark at S03E01');
  });

  it('rolls back and says so when the API refuses', async () => {
    const t = setup();
    t.actions.updateSeriesPrefs.mockImplementationOnce(failed);
    await expect(t.commands.stop(SERIES, 'The Bear')).resolves.toBe(false);
    expect(stopped(t)).toBe(false);
    expect(t.store.getState().stopped[SERIES]).toBeUndefined();
    expect(t.view().prefs?.paused).toBeNull();
    expect(t.toasts.map((toast) => toast.tone)).toEqual(['error']);
  });

  it('rolls back and says so when the action throws (network, a new deployment)', async () => {
    const t = setup();
    t.actions.updateSeriesPrefs.mockImplementationOnce(() =>
      Promise.reject(new Error('Failed to fetch')),
    );
    await expect(t.commands.stop(SERIES, 'The Bear')).resolves.toBe(false);
    expect(t.store.getState().stopped[SERIES]).toBeUndefined();
    expect(t.toasts.map((toast) => toast.tone)).toEqual(['error']);
  });

  it('asks a signed-out visitor to sign in', async () => {
    const t = setup({ signedIn: false });
    await expect(t.commands.stop(SERIES, 'The Bear')).resolves.toBe(false);
    expect(t.promptSignIn).toHaveBeenCalled();
    expect(t.actions.updateSeriesPrefs).not.toHaveBeenCalled();
  });
});

describe('Snoozed: set aside for 3 months, with Undo', () => {
  // NOW is Nov 12, 2026: 90 days on is Feb 10, 2027
  const BACK = NOW + 90 * 86_400_000;

  it('snoozes at once, writes the pref, says when it is back, and Undo puts the prefs back', async () => {
    const t = setup();
    const onUndone = vi.fn();
    const done = t.commands.snooze(SERIES, 'The Bear', { onUndone });
    expect(t.view().prefs).toMatchObject({
      paused: 'snooze',
      snoozedUntil: BACK,
    });
    await expect(done).resolves.toBe(true);
    expect(t.actions.updateSeriesPrefs).toHaveBeenCalledWith(SERIES, {
      paused: 'snooze',
    });
    expect(t.toasts).toEqual([
      expect.objectContaining({ title: 'Snoozed The Bear · back Feb 10' }),
    ]);

    t.toasts[0]?.action?.onClick();
    expect(t.view().prefs).toMatchObject({ paused: null, snoozedUntil: null });
    await flush();
    expect(onUndone).toHaveBeenCalled();
    expect(t.actions.updateSeriesPrefs).toHaveBeenLastCalledWith(SERIES, {
      paused: null,
    });
  });

  it('Undo tells the page only once the write that undid the snooze has landed', async () => {
    const t = setup();
    const onUndone = vi.fn();
    await t.commands.snooze(SERIES, 'The Bear', { onUndone });
    let land: () => void = () => {};
    t.actions.updateSeriesPrefs.mockImplementationOnce(
      (_id: number, patch: Readonly<{ paused?: string | null }>) =>
        new Promise((resolve) => {
          land = () =>
            resolve({
              data: {
                firstTrackingAnsweredAt: null,
                neverAskBefore: false,
                paused: patch.paused ?? null,
                pausedAt: null,
                skipped: [],
              },
              ok: true,
            } as never);
        }),
    );

    t.toasts[0]?.action?.onClick();
    await flush();
    expect(onUndone).not.toHaveBeenCalled();

    land();
    await vi.waitFor(() => expect(onUndone).toHaveBeenCalledTimes(1));
  });

  it('Undo that the API refuses does not tell the page, and shows the error toast', async () => {
    const t = setup();
    const onUndone = vi.fn();
    const onUndo = vi.fn();
    const onUndoFailed = vi.fn();
    await t.commands.snooze(SERIES, 'The Bear', {
      onUndo,
      onUndoFailed,
      onUndone,
    });
    t.actions.updateSeriesPrefs.mockImplementationOnce(failed);

    t.toasts[0]?.action?.onClick();
    expect(onUndo).toHaveBeenCalledTimes(1);
    await flush();

    expect(onUndone).not.toHaveBeenCalled();
    expect(onUndoFailed).toHaveBeenCalledTimes(1);
    expect(t.toasts.at(-1)?.tone).toBe('error');
  });

  it('Back to watching ends it as Keep, at once and quietly', async () => {
    const t = setup();
    await t.commands.snooze(SERIES, 'The Bear');
    await expect(t.commands.resume(SERIES)).resolves.toBe(true);
    expect(t.view().prefs).toMatchObject({
      paused: 'keep',
      snoozedUntil: null,
    });
    expect(t.actions.updateSeriesPrefs).toHaveBeenLastCalledWith(SERIES, {
      paused: 'keep',
    });
    expect(t.toasts).toHaveLength(1);
  });

  it('rolls back with the error toast when the API refuses', async () => {
    const t = setup();
    t.actions.updateSeriesPrefs.mockImplementationOnce(failed);
    await expect(t.commands.snooze(SERIES, 'The Bear')).resolves.toBe(false);
    expect(t.view().prefs?.paused).toBeNull();
    expect(t.toasts.map((toast) => toast.tone)).toEqual(['error']);
  });
});

describe('the library ids after a write', () => {
  it('stay the same object when the show keeps its lists, so no reader re-renders', async () => {
    const t = setup();
    t.store.getState().setLibrary({
      ids: { favorites: [], inProgress: [SERIES], watched: [], watchlist: [] },
      status: 'ready',
    });
    const before = t.store.getState().library;
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    await flush();
    expect(t.view().watched.S03E05).toBeDefined();
    expect(t.store.getState().library).toBe(before);
  });

  it('a list toggle adds the show in the API order and a refusal takes it out again', async () => {
    const t = setup();
    t.store.getState().setLibrary({
      ids: {
        favorites: [1, SERIES + 1],
        inProgress: [],
        watched: [],
        watchlist: [],
      },
      status: 'ready',
    });
    t.actions.setInList.mockReturnValueOnce(
      Promise.resolve({ error: 'failed', ok: false }) as never,
    );
    t.commands.toggleList(SERIES, 'favorites');
    expect(t.store.getState().library).toMatchObject({
      ids: { favorites: [1, SERIES, SERIES + 1] },
    });
    await flush();
    expect(t.store.getState().library).toMatchObject({
      ids: { favorites: [1, SERIES + 1] },
    });
  });
});

describe('a list toggle on a show the store has not seeded', () => {
  const OTHER = 990004;

  it('takes the show out again and says so when the action throws', async () => {
    const t = setup();
    t.store.getState().setLibrary({
      ids: { favorites: [], inProgress: [], watched: [], watchlist: [] },
      status: 'ready',
    });
    t.actions.setInList.mockImplementationOnce(() =>
      Promise.reject(new Error('Failed to fetch')),
    );
    t.commands.toggleList(OTHER, 'favorites');
    expect(t.store.getState().library).toMatchObject({
      ids: { favorites: [OTHER] },
    });
    await flush();
    expect(t.store.getState().library).toMatchObject({
      ids: { favorites: [] },
    });
    expect(t.toasts.map((toast) => toast.tone)).toEqual(['error']);
  });
});

describe('markNext on a show the store has not seeded', () => {
  const OTHER = 990003;
  const seedAfter = (watched: number): SeriesSeed => ({
    fetchedAt: NOW,
    over: false,
    seasons: [{ airedEpisodeCount: 9, episodeCount: 9, seasonNumber: 1 }],
    seriesId: OTHER,
    status: {
      isFavorited: false,
      isWatchlisted: false,
      prefs: {
        firstTrackingAnsweredAt: null,
        neverAskBefore: false,
        skipped: [],
      },
    },
    watched: Array.from({ length: watched }, (_, index) => ({
      episodeNumber: index + 1,
      seasonNumber: 1,
      watchedAt: 1000,
    })),
  });

  it('seeds the store with the show after the write, and an older seed can’t undo it', async () => {
    const t = setup();
    t.actions.markNextEpisode.mockResolvedValue({
      data: {
        episode: { episodeNumber: 8, seasonNumber: 1 },
        seed: seedAfter(8),
        watched: [],
      },
      ok: true,
    });
    await t.commands.markNext(OTHER);
    const view = () => t.store.getState().series[OTHER]?.view;
    expect(view()?.watched.S01E08).toBeDefined();
    expect(t.toasts.at(-1)?.title).toBe('Marked S01E08 · Just now');

    // the Remote's own seed, read before the write, lands late
    t.store.getState().seed({ ...seedAfter(7), fetchedAt: NOW - 500 }, 'late');
    expect(view()?.watched.S01E08).toBeDefined();
  });

  it('Mark next on an unseeded show ends its stop and takes it off the watchlist', async () => {
    const t = setup();
    await t.commands.stop(OTHER, 'Dark');
    t.actions.markNextEpisode.mockResolvedValue({
      data: {
        episode: { episodeNumber: 1, seasonNumber: 1 },
        seed: { seasons: [], seriesId: OTHER },
        watched: [],
      },
      ok: true,
    });
    t.store.getState().setLibrary({
      ids: { favorites: [], inProgress: [], watched: [], watchlist: [OTHER] },
      status: 'ready',
    });
    await t.commands.markNext(OTHER);
    expect(t.store.getState().stopped[OTHER]).toBe(false);
    expect(t.store.getState().library).toMatchObject({
      ids: { inProgress: [OTHER], watchlist: [] },
    });
  });
});

describe('markNext when the action throws', () => {
  it('resolves null with the error toast', async () => {
    const t = setup();
    t.actions.markNextEpisode.mockRejectedValue(new Error('Failed to fetch'));
    await expect(t.commands.markNext(990005)).resolves.toBeNull();
    expect(t.toasts.map((toast) => toast.tone)).toEqual(['error']);
  });
});

describe('a show whose viewer read failed (unavailable)', () => {
  const unavailableSeed: SeriesSeed = {
    over: false,
    seasons: [{ airedEpisodeCount: 10, episodeCount: 10, seasonNumber: 3 }],
    seriesId: SERIES,
    unavailable: true,
  };

  it('refuses every command: no optimistic change, no write, one toast', async () => {
    const t = setup();
    t.store.setState({ series: {} });
    t.store.getState().seed(unavailableSeed, 'unavailable');
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    t.commands.toggleList(SERIES, 'favorites');
    t.commands.toggleScope(SERIES);
    expect(await t.commands.markNext(SERIES)).toBeNull();
    expect(await t.commands.stop(SERIES, 'The Bear')).toBe(false);
    await flush();
    expect(t.view().watched).toEqual({});
    expect(t.view().status).toBeNull();
    expect(t.actions.markEpisodes).not.toHaveBeenCalled();
    expect(t.actions.setInList).not.toHaveBeenCalled();
    expect(t.actions.markScope).not.toHaveBeenCalled();
    expect(t.toasts.at(-1)).toMatchObject({ tone: 'error' });
  });

  it('works again once the retry seeds the real state', async () => {
    const t = setup();
    t.store.setState({ series: {} });
    t.store.getState().seed(unavailableSeed, 'unavailable');
    t.store
      .getState()
      .seed(
        { ...unavailableSeed, fetchedAt: NOW, unavailable: undefined },
        'retry',
      );
    expect(t.view().unavailable).toBeUndefined();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    expect(t.view().watched.S03E05).toBeDefined();
  });
});

describe('starting a show takes it off the watchlist at once', () => {
  const onWatchlist = () => {
    const t = setup({ watched: [], watchlisted: true });
    t.store.getState().setLibrary({
      ids: { favorites: [], inProgress: [], watched: [], watchlist: [SERIES] },
      status: 'ready',
    });
    return t;
  };
  const watchlistIds = (t: ReturnType<typeof setup>) => {
    const { library } = t.store.getState();
    return library.status === 'ready' ? library.ids.watchlist : null;
  };

  it('the first regular episode parks it, and the library follows when saved', async () => {
    const t = onWatchlist();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 1 });
    expect(t.view().status?.isWatchlisted).toBe(false);
    await flush();
    expect(watchlistIds(t)).toEqual([]);
    expect(t.store.getState().library).toMatchObject({
      ids: { inProgress: [SERIES] },
    });
  });

  it('a failed save puts it back', async () => {
    const t = onWatchlist();
    t.actions.markEpisodes.mockImplementationOnce(failed);
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 1 });
    expect(t.view().status?.isWatchlisted).toBe(false);
    await flush();
    expect(t.view().status?.isWatchlisted).toBe(true);
    expect(watchlistIds(t)).toEqual([SERIES]);
  });

  it('Undo back to nothing watched puts it back, as the API does', async () => {
    const t = onWatchlist();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 1 });
    await flush();
    expect(watchlistIds(t)).toEqual([]);
    t.toasts.at(-1)?.action?.onClick();
    await flush();
    expect(t.view().status?.isWatchlisted).toBe(true);
    expect(watchlistIds(t)).toEqual([SERIES]);
  });

  it('a special keeps it on the watchlist', async () => {
    const t = setup({
      seasons: [
        { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 0 },
        { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 },
      ],
      watched: [],
      watchlisted: true,
    });
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 0 });
    await flush();
    expect(t.view().status?.isWatchlisted).toBe(true);
  });

  it('a show with only specials watched can go on the watchlist', async () => {
    const t = setup({
      seasons: [
        { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 0 },
        { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 },
      ],
      watched: [{ episodeNumber: 1, seasonNumber: 0, watchedAt: 500 }],
    });
    t.commands.toggleList(SERIES, 'watchlist');
    await flush();
    expect(t.actions.setInList).toHaveBeenCalledWith({
      list: 'watchlist',
      seriesId: SERIES,
      value: true,
    });
  });
});

describe('watching a stopped show ends the stop at once', () => {
  const stoppedHere = async () => {
    const t = setup({
      seasons: [
        { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 0 },
        { airedEpisodeCount: 4, episodeCount: 4, seasonNumber: 1 },
      ],
      watched: [{ episodeNumber: 1, seasonNumber: 1, watchedAt: 1000 }],
    });
    await t.commands.stop(SERIES, 'The Bear');
    return t;
  };
  const stopped = (t: ReturnType<typeof setup>) =>
    isStoppedHere(t.store.getState(), SERIES);

  it('a mark ends it before the API answers, as Keep, and its toast says so', async () => {
    const t = await stoppedHere();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 2, seasonNumber: 1 });
    expect(stopped(t)).toBe(false);
    expect(t.view().prefs?.paused).toBe('keep');
    expect(t.toasts.at(-1)?.title).toMatch(/ · Watching again$/);
    await flush();
    expect(stopped(t)).toBe(false);
  });

  it('a whole-season mark and Seen it end it too', async () => {
    const t = await stoppedHere();
    t.commands.toggleScope(SERIES, 1);
    expect(stopped(t)).toBe(false);
    const seen = await stoppedHere();
    seen.commands.markSeen(SERIES, 'The Bear');
    expect(stopped(seen)).toBe(false);
  });

  it('a failed save stops it again', async () => {
    const t = await stoppedHere();
    t.actions.markEpisodes.mockImplementationOnce(failed);
    t.commands.toggleEpisode(SERIES, { episodeNumber: 2, seasonNumber: 1 });
    await flush();
    expect(stopped(t)).toBe(true);
  });

  it('a special leaves it stopped, and says nothing of it', async () => {
    const t = await stoppedHere();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 0 });
    expect(stopped(t)).toBe(true);
    expect(t.toasts.at(-1)?.title).not.toMatch(/Watching again/);
    await flush();
    expect(stopped(t)).toBe(true);
  });

  it('an unmark or Undo putting marks back leave it stopped', async () => {
    const t = await stoppedHere();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 1 });
    await flush();
    expect(stopped(t)).toBe(true);
    // Undo of the unmark puts S01E01 back
    t.toasts.at(-1)?.action?.onClick();
    await flush();
    expect(t.view().watched.S01E01).toBeDefined();
    expect(stopped(t)).toBe(true);
  });

  it('Undo of the mark that ended it stops it again, at the same place', async () => {
    const t = await stoppedHere();
    const place = t.view().prefs?.stoppedAt;
    t.commands.toggleEpisode(SERIES, { episodeNumber: 2, seasonNumber: 1 });
    await flush();
    t.toasts.at(-1)?.action?.onClick();
    await flush();
    expect(t.view().watched.S01E02).toBeUndefined();
    expect(stopped(t)).toBe(true);
    expect(t.view().prefs?.stoppedAt).toEqual(place);
    expect(t.actions.updateSeriesPrefs).toHaveBeenLastCalledWith(SERIES, {
      paused: 'stop',
    });
  });
});

describe('an episode write moves the store past older page data', () => {
  /** The test seed (`seed`), read again at `fetchedAt` without S03E05 */
  const olderSeed = (fetchedAt: number): SeriesSeed => ({
    fetchedAt,
    over: false,
    seasons: [
      { airedEpisodeCount: 4, episodeCount: 4, seasonNumber: 1 },
      { airedEpisodeCount: 10, episodeCount: 10, seasonNumber: 3 },
    ],
    seriesId: SERIES,
    status: {
      isFavorited: false,
      isWatchlisted: false,
      prefs: {
        firstTrackingAnsweredAt: null,
        neverAskBefore: false,
        skipped: ['S03E02'],
      },
    },
    watched: [{ episodeNumber: 1, seasonNumber: 3, watchedAt: 1000 }],
  });

  it('a seed fetched before a settled single mark can’t undo it', async () => {
    const t = setup();
    const real = t.actions.markEpisodes.getMockImplementation()!;
    t.actions.markEpisodes.mockImplementationOnce((input) =>
      real(input).then((result) => ({ ...result, at: NOW + 5_000 })),
    );
    t.commands.toggleEpisode(SERIES, { episodeNumber: 5, seasonNumber: 3 });
    await flush();
    t.store.getState().seed(olderSeed(NOW + 1_000), 'older');
    expect(t.view().watched.S03E05).toBeDefined();
  });

  it('a failure part-way: a seed fetched before it can’t undo what saved', async () => {
    const COUNT = MAX_EPISODES_PER_MARK_ACTION + 1;
    const seasons = [
      { airedEpisodeCount: COUNT, episodeCount: COUNT, seasonNumber: 1 },
    ];
    const t = setup({ seasons, watched: [] });
    const real = t.actions.markEpisodes.getMockImplementation()!;
    t.actions.markEpisodes
      .mockImplementationOnce((input) =>
        real(input).then((result) => ({ ...result, at: NOW + 5_000 })),
      )
      .mockImplementationOnce(failed);
    const refs = Array.from({ length: COUNT }, (_, index) => ({
      episodeNumber: index + 1,
      seasonNumber: 1,
    }));
    t.commands.markEpisodes(SERIES, refs, { kind: 'now' }, 'Season 1');
    await flush();
    t.store
      .getState()
      .seed({ ...olderSeed(NOW + 1_000), seasons, watched: [] }, 'older');
    expect(t.view().watched.S01E01).toBeDefined();
  });
});

describe('a skip too big for one request that fails part-way', () => {
  const COUNT = MAX_EPISODES_PER_MARK_ACTION + 1;
  const refs = Array.from({ length: COUNT }, (_, index) => ({
    episodeNumber: index + 1,
    seasonNumber: 1,
  }));

  it('keeps the skips that saved, without the ones the API refused', async () => {
    const t = setup({
      seasons: [
        { airedEpisodeCount: COUNT, episodeCount: COUNT, seasonNumber: 1 },
      ],
      watched: [],
    });
    const real = t.actions.updateSeriesPrefs.getMockImplementation()!;
    t.actions.updateSeriesPrefs
      // the API keeps all but S01E01 (an episode TMDB doesn't list)
      .mockImplementationOnce((id, patch) =>
        real(id, { skip: patch.skip?.filter((code) => code !== 'S01E01') }),
      )
      .mockImplementationOnce(failed);
    t.commands.setWhen(SERIES, refs, { kind: 'skip' }, 'Season 1');
    await flush();
    // the first request's 1,999 kept, and the seed's S03E02
    expect(t.view().skipped).toHaveLength(MAX_EPISODES_PER_MARK_ACTION);
    expect(t.view().skipped).not.toContain('S01E01');
    expect(t.view().skipped).not.toContain(`S01E${COUNT}`);
    expect(t.toasts.at(-1)?.title).toBe(
      'Saved part of it. The rest is back as it was.',
    );
  });

  it('keeps the unskips that saved', async () => {
    const t = setup({
      seasons: [
        { airedEpisodeCount: COUNT, episodeCount: COUNT, seasonNumber: 1 },
      ],
      watched: [],
    });
    t.commands.setWhen(SERIES, refs, { kind: 'skip' }, 'Season 1');
    await flush();
    expect(t.view().skipped).toHaveLength(COUNT + 1);
    const real = t.actions.updateSeriesPrefs.getMockImplementation()!;
    t.actions.updateSeriesPrefs
      .mockImplementationOnce((id, patch) => real(id, patch))
      .mockImplementationOnce(failed);
    t.commands.setWhen(SERIES, refs, { kind: 'unmark' }, 'Season 1');
    await flush();
    // the first request's unskips saved; the last one is skipped again
    expect(t.view().skipped).toEqual([`S01E${COUNT}`, 'S03E02']);
  });
});

describe('culmination: the viewer’s own action finished the show or a season', () => {
  /** Ended, S1 four of four, S3 ten of ten; `open` lists what is still to watch */
  const nearlyDone = (open: ReadonlyArray<string>) => {
    const watched = [
      ...[1, 2, 3, 4].map((episodeNumber) => ({
        episodeNumber,
        seasonNumber: 1,
      })),
      ...[1, 3, 4, 5, 6, 7, 8, 9, 10].map((episodeNumber) => ({
        episodeNumber,
        seasonNumber: 3,
      })),
    ]
      .filter((ref) => !open.includes(codeOf(ref)))
      .map((ref) => ({ ...ref, watchedAt: 1000 }));
    return setup({ over: true, watched });
  };
  const culmination = (t: ReturnType<typeof setup>) =>
    t.store.getState().culmination;

  it('the last open episode of the show: finished, and its season, at once', () => {
    const t = nearlyDone(['S03E10']);
    t.commands.toggleEpisode(SERIES, { episodeNumber: 10, seasonNumber: 3 });
    // before the write answers: the moment follows the optimistic mark
    expect(culmination(t)).toMatchObject({
      finished: true,
      seasons: [3],
      seriesId: SERIES,
    });
  });

  it('the last open episode of a season, with more left in the show: the season only', () => {
    const t = nearlyDone(['S01E04', 'S03E10']);
    t.commands.toggleEpisode(SERIES, { episodeNumber: 4, seasonNumber: 1 });
    expect(culmination(t)).toMatchObject({ finished: false, seasons: [1] });
  });

  it('a mark that completes nothing says nothing', () => {
    const t = nearlyDone(['S03E09', 'S03E10']);
    t.commands.toggleEpisode(SERIES, { episodeNumber: 9, seasonNumber: 3 });
    expect(culmination(t)).toBeNull();
  });

  it('the hero eye, a paint run, the picker and I’m up to finish too', () => {
    const eye = nearlyDone(['S01E04', 'S03E10']);
    eye.commands.toggleScope(SERIES);
    expect(culmination(eye)).toMatchObject({ finished: true, seasons: [1, 3] });

    const paint = nearlyDone(['S03E09', 'S03E10']);
    paint.commands.paintRun(
      SERIES,
      [
        { episodeNumber: 9, seasonNumber: 3 },
        { episodeNumber: 10, seasonNumber: 3 },
      ],
      'mark',
    );
    expect(culmination(paint)).toMatchObject({ finished: true, seasons: [3] });

    const picker = nearlyDone(['S03E10']);
    picker.commands.setWhen(
      SERIES,
      [{ episodeNumber: 10, seasonNumber: 3 }],
      { kind: 'now' },
      'S03E10',
    );
    expect(culmination(picker)).toMatchObject({ finished: true });

    const upTo = nearlyDone(['S03E10']);
    upTo.commands.markUpTo(
      SERIES,
      { episodeNumber: 10, seasonNumber: 3 },
      { kind: 'now' },
    );
    expect(culmination(upTo)).toMatchObject({ finished: true });
  });

  it('the second mark of a quick run that finishes it plays', () => {
    const t = nearlyDone(['S03E09', 'S03E10']);
    t.commands.toggleEpisode(SERIES, { episodeNumber: 9, seasonNumber: 3 });
    t.commands.toggleEpisode(SERIES, { episodeNumber: 10, seasonNumber: 3 });
    expect(t.toasts.at(-1)?.title).toBe('Marked S03E09–S03E10 · Just now');
    expect(culmination(t)).toMatchObject({ finished: true, seasons: [3] });
  });

  it('each finish is a new moment', async () => {
    const t = nearlyDone(['S03E10']);
    t.commands.toggleEpisode(SERIES, { episodeNumber: 10, seasonNumber: 3 });
    const first = culmination(t)?.key;
    await flush();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 10, seasonNumber: 3 });
    await flush();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 10, seasonNumber: 3 });
    expect(culmination(t)?.key).not.toBe(first);
  });

  it('Undo never plays it: neither the Undo of an unmark that re-finishes the show', async () => {
    const t = nearlyDone([]);
    t.commands.toggleEpisode(SERIES, { episodeNumber: 10, seasonNumber: 3 });
    await flush();
    t.toasts.at(-1)?.action?.onClick();
    expect(t.view().watched.S03E10).toBeDefined();
    expect(culmination(t)).toBeNull();
  });

  it('nor Try again after a failed finish', async () => {
    const t = nearlyDone(['S03E10']);
    t.actions.markEpisodes.mockImplementationOnce(failed);
    t.commands.toggleEpisode(SERIES, { episodeNumber: 10, seasonNumber: 3 });
    const played = culmination(t)?.key;
    await flush();
    t.toasts.at(-1)?.action?.onClick();
    expect(t.view().watched.S03E10).toBeDefined();
    expect(culmination(t)?.key).toBe(played);
  });

  it('answers about the past never play it: Finished it all, Seen it', () => {
    const prompt = nearlyDone(['S03E10']);
    prompt.commands.answerFirstTracking(SERIES, 'finished');
    expect(prompt.view().watched.S03E10).toBeDefined();
    expect(culmination(prompt)).toBeNull();

    const seen = nearlyDone(['S03E10']);
    seen.commands.markSeen(SERIES, 'The Bear');
    expect(seen.view().watched.S03E10).toBeDefined();
    expect(culmination(seen)).toBeNull();
  });

  it('a seed that brings the show finished (another device, a refresh) never plays it', () => {
    const t = nearlyDone(['S03E10']);
    t.store.getState().seed(
      {
        fetchedAt: NOW,
        over: false,
        seasons: t.view().seasons,
        seriesId: SERIES,
        watched: [
          ...Object.keys(t.view().watched).map((code) => ({
            ...parseCode(code)!,
            watchedAt: 1000,
          })),
          { episodeNumber: 10, seasonNumber: 3, watchedAt: 2000 },
        ],
      },
      'later',
    );
    expect(t.view().watched.S03E10).toBeDefined();
    expect(culmination(t)).toBeNull();
  });

  it('caught up on a show still airing is not finished, nor is a season with episodes to come', () => {
    const t = setup({
      seasons: [{ airedEpisodeCount: 2, episodeCount: 8, seasonNumber: 1 }],
      skipped: [],
      watched: [{ episodeNumber: 1, seasonNumber: 1, watchedAt: 1000 }],
    });
    t.commands.toggleEpisode(SERIES, { episodeNumber: 2, seasonNumber: 1 });
    expect(t.view().watched.S01E02).toBeDefined();
    expect(culmination(t)).toBeNull();
  });

  it('specials never count as a season', () => {
    const t = setup({
      seasons: [
        { airedEpisodeCount: 1, episodeCount: 1, seasonNumber: 0 },
        { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 },
      ],
      skipped: [],
      watched: [{ episodeNumber: 1, seasonNumber: 1, watchedAt: 1000 }],
    });
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 0 });
    expect(culmination(t)).toBeNull();
  });
});

describe('Not this show: the unmark toast of what a sync wrote (HS States 4)', () => {
  const TAG = 'netflix-sync:7f9c2c1e-5b8a-4d3e-9f10-2a6b8c4d5e6f';
  const synced = () =>
    setup({
      watched: [
        {
          episodeNumber: 1,
          importId: TAG,
          seasonNumber: 3,
          source: 'netflix-sync',
          watchedAt: 1000,
        },
        { episodeNumber: 3, seasonNumber: 3, watchedAt: 2000 },
      ],
    });

  it('offers Wrong series beside Undo when the unmarked episodes came from a sync', async () => {
    const t = synced();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 3 });
    await flush();
    const toast = t.toasts.at(-1);
    expect(toast?.action?.label).toBe('Undo');
    expect(toast?.secondaryAction?.label).toBe('Wrong series');
  });

  it('a mark made here gets today’s toast, nothing more', async () => {
    const t = synced();
    t.commands.toggleEpisode(SERIES, { episodeNumber: 3, seasonNumber: 3 });
    await flush();
    expect(t.toasts.at(-1)?.secondaryAction).toBeUndefined();
  });

  it('remembers it for that service, then the toast says so in place, with Undo that forgets it', async () => {
    const t = synced();
    t.commands.paintRun(
      SERIES,
      [
        { episodeNumber: 1, seasonNumber: 3 },
        { episodeNumber: 3, seasonNumber: 3 },
      ],
      'unmark',
    );
    await flush();
    const offer = t.toasts.at(-1)?.secondaryAction;
    expect(offer?.stays).toBe(true);
    offer?.onClick();
    await flush();
    expect(t.actions.rememberNotThisShow).toHaveBeenCalledWith({
      seriesId: SERIES,
      service: 'netflix',
    });
    const done = t.toasts.at(-1);
    expect(done?.title).toBe('Netflix won’t match “Task” to Task (2025) again');
    expect(done?.action?.label).toBe('Undo');
    done?.action?.onClick();
    await flush();
    expect(t.actions.forgetNotThisShow).toHaveBeenCalledWith({
      seriesId: SERIES,
      service: 'netflix',
      title: 'task',
    });
  });

  it('no title to remember: a quiet line, not an error', async () => {
    const t = synced();
    t.actions.rememberNotThisShow.mockImplementationOnce(() =>
      Promise.resolve({ error: 'not-found', ok: false }),
    );
    t.commands.toggleEpisode(SERIES, { episodeNumber: 1, seasonNumber: 3 });
    await flush();
    t.toasts.at(-1)?.secondaryAction?.onClick();
    await flush();
    expect(t.toasts.at(-1)).toEqual({
      title: 'Netflix has no title to remember for this series',
    });
  });
});
