import { beforeEach, describe, expect, it, vi } from 'vitest';

const getDurationPage = vi.fn();
vi.mock('@/lib/discover/data/duration', () => ({
  getDurationPage: (...args: unknown[]) => getDurationPage(...args),
}));

const { loadMoreDuration } = await import('./loadMoreDuration');
const { durationCursor } = await import(
  '@/lib/discover/duration/durationCursor'
);

beforeEach(() => {
  getDurationPage.mockReset();
  getDurationPage.mockResolvedValue({ items: [], nextPage: null });
});

describe('loadMoreDuration: the pages the API serves (2 to 500)', () => {
  it.each(['2', '10', '499', '500'])('reads page %s', async (cursor) => {
    expect(await loadMoreDuration('one-weekend', cursor)).not.toBeNull();
    expect(getDurationPage).toHaveBeenCalledWith('one-weekend', Number(cursor));
  });

  it.each(['501', '999', '1', '0', '02', '1000', '', 'x'])(
    'asks nothing for %j',
    async (cursor) => {
      expect(await loadMoreDuration('one-weekend', cursor)).toBeNull();
      expect(getDurationPage).not.toHaveBeenCalled();
    },
  );

  it('asks nothing for a bucket that is no length', async () => {
    expect(await loadMoreDuration('forever', '2')).toBeNull();
  });
});

describe('durationCursor: the grid never offers a page past the last', () => {
  it('names the next page up to 500', () => {
    expect(durationCursor(2)).toBe('2');
    expect(durationCursor(500)).toBe('500');
  });

  it('ends the grid at the API’s last page, or at none', () => {
    expect(durationCursor(501)).toBeNull();
    expect(durationCursor(null)).toBeNull();
  });
});
