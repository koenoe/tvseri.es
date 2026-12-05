import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: (error: unknown) =>
    error instanceof Error && error.name === 'UnrecognizedActionError',
}));

import { flush, NOW, SERIES, setup } from '../testing/commandsHarness';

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

describe('setWait: Wait to binge', () => {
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
    expect(toast?.title).toBe(
      'Tulsa King: waiting to binge · all 10 out Fri Dec 18',
    );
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
      'The Pitt: waiting to binge · all 10 out: date to come',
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
