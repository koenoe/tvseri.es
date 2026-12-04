import { beforeEach, describe, expect, it, vi } from 'vitest';

import { viewerWith } from '@/auth/testing/viewerContext';

const { readSeriesSeed } = vi.hoisted(() => ({ readSeriesSeed: vi.fn() }));
vi.mock('@/lib/marking/server/seed', () => ({ readSeriesSeed }));

const { seedFor } = await import('./viewerSeed');

const SERIES: Parameters<typeof seedFor>[1] = {
  id: 7,
  seasons: [],
  status: 'Returning Series',
};

beforeEach(() => {
  readSeriesSeed.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('seedFor', () => {
  it('a visitor: the seasons only, and no read', async () => {
    expect(await seedFor(null, SERIES)).toEqual({
      seed: { over: false, seasons: [], seriesId: 7 },
      signedIn: false,
    });
    expect(readSeriesSeed).not.toHaveBeenCalled();
  });

  it('the viewer’s seed, read with their token and no profile', async () => {
    const ctx = viewerWith({});
    const seed = { seasons: [], seriesId: 7, watched: [] };
    readSeriesSeed.mockResolvedValue(seed);
    expect(await seedFor(ctx, SERIES)).toEqual({ seed, signedIn: true });
    expect(readSeriesSeed).toHaveBeenCalledWith(ctx, 7, SERIES);
    expect(ctx.user).not.toHaveBeenCalled();
  });

  it('a failed read seeds unavailable, never a fake zero', async () => {
    readSeriesSeed.mockRejectedValue(new Error('down'));
    expect(await seedFor(viewerWith({}), SERIES)).toEqual({
      seed: { over: false, seasons: [], seriesId: 7, unavailable: true },
      signedIn: true,
    });
  });
});
