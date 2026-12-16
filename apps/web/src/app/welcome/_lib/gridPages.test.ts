import type { AppWelcomeSuggestions, AppWelcomeTile } from '@tvseri.es/schemas';
import { describe, expect, it, vi } from 'vitest';

import { createGridPages, LOADING_GRID } from './gridPages';

const tile = (seriesId: number): AppWelcomeTile => ({
  backdropColor: null,
  poster: null,
  premiere: null,
  seasons: null,
  seriesId,
  slug: `s-${seriesId}`,
  state: null,
  subline: null,
  title: `Series ${seriesId}`,
});

const page = (
  ids: ReadonlyArray<number>,
  nextPage: number | null = null,
): AppWelcomeSuggestions => ({
  items: ids.map(tile),
  nextPage,
  top: null,
});

const GB = { region: 'GB', services: [8] };

/** A read whose answers the test hands out by hand */
function deferredReads() {
  const pending: Array<(answer: AppWelcomeSuggestions | null) => void> = [];
  const read = vi.fn(
    () =>
      new Promise<AppWelcomeSuggestions | null>((resolve) => {
        pending.push(resolve);
      }),
  );
  return { pending, read };
}

describe('createGridPages', () => {
  it('shows a page only once its tiles have settled (states layered)', async () => {
    const order: string[] = [];
    const store = createGridPages(GB, {
      read: async () => page([1, 2], 2),
      settle: async () => {
        order.push('settled');
      },
    });
    const loading = store.getState().load('watching', 1);
    expect(store.getState().grids.watching).toEqual(LOADING_GRID);
    await loading;
    order.push('shown');
    expect(order).toEqual(['settled', 'shown']);
    expect(store.getState().grids.watching).toMatchObject({
      nextPage: 2,
      status: 'ready',
    });
  });

  it('adds a later page after the earlier ones, each series once', async () => {
    const read = vi
      .fn()
      .mockResolvedValueOnce(page([1, 2], 2))
      .mockResolvedValueOnce(page([2, 3]));
    const store = createGridPages(GB, { read, settle: async () => {} });
    await store.getState().load('watching', 1);
    const more = store.getState().load('watching', 2);
    expect(store.getState().grids.watching?.status).toBe('more');
    await more;
    const grid = store.getState().grids.watching;
    expect(grid?.items.map((t) => t.seriesId)).toEqual([1, 2, 3]);
    expect(grid?.nextPage).toBeNull();
    expect(read).toHaveBeenLastCalledWith(GB, 'watching', 2);
  });

  it('keeps what it had and says error when a page fails', async () => {
    const read = vi
      .fn()
      .mockResolvedValueOnce(page([1], 2))
      .mockResolvedValueOnce(null);
    const store = createGridPages(GB, { read, settle: async () => {} });
    await store.getState().load('top-rated', 1);
    await store.getState().load('top-rated', 2);
    expect(store.getState().grids['top-rated']).toMatchObject({
      items: [tile(1)],
      nextPage: 2,
      status: 'error',
    });
  });

  it('a new scope clears the grids, drops answers for the old one and hands back today’s top', async () => {
    const { pending, read } = deferredReads();
    const store = createGridPages(GB, { read, settle: async () => {} });
    const old = store.getState().load('watching', 1);
    const US = { region: 'US', services: [] };
    const rescoped = store.getState().rescope(US);
    expect(store.getState().scope).toBe(US);
    pending[0]?.(page([1]));
    await old;
    expect(store.getState().grids.watching).toEqual(LOADING_GRID);
    const top = {
      backdrop: '/b.jpg',
      backdropColor: null,
      label: 'Today’s top series',
      seriesId: 9,
      title: 'Nine',
    };
    pending[1]?.({ ...page([9]), top });
    expect(await rescoped).toEqual(top);
    expect(read).toHaveBeenLastCalledWith(US, 'watching', 1);
    expect(store.getState().grids.watching?.items).toEqual([tile(9)]);
  });

  it('the same scope again changes nothing', async () => {
    const read = vi.fn().mockResolvedValue(page([1]));
    const store = createGridPages(GB, { read, settle: async () => {} });
    await store.getState().load('watching', 1);
    const before = store.getState().grids;
    await store.getState().rescope({ region: 'GB', services: [8] });
    expect(store.getState().grids).toBe(before);
    expect(read).toHaveBeenCalledTimes(1);
  });
});
