import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import { flush, NOW, SERIES, setup } from '../testing/commandsHarness';
import type { SeriesSeed } from '../types';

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

  it('answers a refused press with its nothing-happened value, so the press gate still opens', async () => {
    const t = setup();
    t.store.setState({ series: {} });
    t.store.getState().seed(unavailableSeed, 'unavailable');
    const ref = { episodeNumber: 5, seasonNumber: 3 };
    await expect(t.commands.toggleEpisode(SERIES, ref)).resolves.toBe(
      undefined,
    );
    await expect(t.commands.toggleScope(SERIES)).resolves.toBe(undefined);
    await expect(
      t.commands.markEpisodes(SERIES, [ref], { kind: 'now' }, 'S03E05'),
    ).resolves.toBe(undefined);
    await expect(t.commands.resume(SERIES)).resolves.toBe(false);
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
