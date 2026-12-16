import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import { flush, NOW, ok, SERIES, setup } from '../testing/commandsHarness';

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

describe('unmarkScope (the welcome’s Remove)', () => {
  it('unmarks every watched regular episode of a show still in progress, where the eye would mark the rest', async () => {
    const t = setup({
      watched: [1, 2].map((episodeNumber) => ({
        episodeNumber,
        seasonNumber: 1,
        watchedAt: 1000,
      })),
    });
    t.commands.unmarkScope(SERIES);
    expect(t.toasts.at(-1)?.title).toBe('The whole series unmarked');
    expect(Object.keys(t.view().watched)).toEqual([]);
    await flush();
    expect(t.actions.unmarkScope).toHaveBeenCalledWith({
      seasonNumber: undefined,
      seriesId: SERIES,
    });
    expect(t.actions.markScope).not.toHaveBeenCalled();
    t.toasts.at(-1)?.action?.onClick();
    expect(Object.keys(t.view().watched).sort()).toEqual(['S01E01', 'S01E02']);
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
