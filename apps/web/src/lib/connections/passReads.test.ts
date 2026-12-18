import { describe, expect, it, vi } from 'vitest';

const loadSeriesOrNull = vi.hoisted(() => vi.fn());
vi.mock('@/lib/series/loaders', () => ({ loadSeriesOrNull }));
vi.mock('@/lib/welcome/broughtIn', () => ({ loadSeriesTiles: async () => [] }));

import { loadPassReads } from './passReads';

const mark = {
  episodeNumber: 1,
  seasonNumber: 2,
  seriesId: 7,
  title: 'The Bear',
  watchedAt: 1,
};
const lastOf = async () =>
  (
    await loadPassReads('Netflix', 'Last watched', {
      recent: [mark],
      week: [],
    })
  ).lastWatched;

describe('loadPassReads', () => {
  // TMDB's mapper words a missing poster as ''
  it('has null for a picture its series lacks, never an empty address', async () => {
    loadSeriesOrNull.mockResolvedValue({ posterImage: '', title: 'The Bear' });
    expect(await lastOf()).toMatchObject({
      backdrop: null,
      logo: null,
      poster: null,
    });
  });

  it('keeps the mark’s own title when its series can’t be read', async () => {
    loadSeriesOrNull.mockResolvedValue(null);
    expect(await lastOf()).toMatchObject({ backdrop: null, title: 'The Bear' });
  });

  it('takes the series from your own mark, the time from the service', async () => {
    loadSeriesOrNull.mockResolvedValue({
      backdropImage: 'wide.jpg',
      title: 'The Bear',
    });
    const { lastWatched } = await loadPassReads(
      'Netflix',
      'Last watched',
      { recent: [], week: [] },
      { episodeTitle: 'Beef', mark, title: 'The Bear', watchedAt: 5 },
    );
    expect(lastWatched).toMatchObject({
      at: { at: 5 },
      backdrop: 'wide.jpg',
      code: 'S02E01',
      seriesId: 7,
    });
  });
});
