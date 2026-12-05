import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import { MAX_EPISODES_PER_MARK_ACTION } from '@tvseri.es/schemas';

import { failed, flush, ok, SERIES, setup } from '../testing/commandsHarness';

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
