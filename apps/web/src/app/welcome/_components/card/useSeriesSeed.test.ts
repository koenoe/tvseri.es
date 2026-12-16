// @vitest-environment jsdom

import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const ensureSeries = vi.fn<() => Promise<boolean>>();
let storeView: { seasons: [] } | undefined;
// one store for the tab, as MarkingProvider gives
const store = {};

vi.mock('@/lib/marking/ensureSeries', () => ({
  ensureSeries: () => ensureSeries(),
}));
vi.mock('@/lib/marking/MarkingProvider', () => ({
  useMarkingStore: (
    select: (state: { series: Record<number, { view?: unknown }> }) => unknown,
  ) => select({ series: { 7: { view: storeView } } }),
  useMarkingStoreApi: () => store,
}));

import useSeriesSeed from './useSeriesSeed';

beforeEach(() => {
  ensureSeries.mockReset();
  storeView = undefined;
});

const renderSeed = (open: boolean) =>
  renderHook(({ isOpen }) => useSeriesSeed(7, isOpen), {
    initialProps: { isOpen: open },
  });

describe('useSeriesSeed', () => {
  it('seeds once per opening, and a failure doesn’t outlive it', async () => {
    ensureSeries.mockResolvedValue(false);
    const seed = renderSeed(true);
    await waitFor(() => expect(seed.result.current.failed).toBe(true));
    expect(ensureSeries).toHaveBeenCalledTimes(1);

    // closed (the card keeps its series for the exit), then opened again
    seed.rerender({ isOpen: false });
    expect(ensureSeries).toHaveBeenCalledTimes(1);
    ensureSeries.mockResolvedValue(true);
    seed.rerender({ isOpen: true });
    expect(seed.result.current.failed).toBe(false);
    await waitFor(() => expect(ensureSeries).toHaveBeenCalledTimes(2));
  });

  it('tries again on retry', async () => {
    ensureSeries.mockResolvedValue(false);
    const seed = renderSeed(true);
    await waitFor(() => expect(seed.result.current.failed).toBe(true));
    act(() => seed.result.current.retry());
    expect(seed.result.current.failed).toBe(false);
    await waitFor(() => expect(ensureSeries).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(seed.result.current.failed).toBe(true));
  });

  it('reads nothing once the series is seeded, and its view clears a failure', async () => {
    ensureSeries.mockResolvedValue(false);
    const seed = renderSeed(true);
    await waitFor(() => expect(seed.result.current.failed).toBe(true));
    storeView = { seasons: [] };
    seed.rerender({ isOpen: true });
    expect(seed.result.current.failed).toBe(false);
    expect(seed.result.current.view).toBe(storeView);
    expect(ensureSeries).toHaveBeenCalledTimes(1);
  });
});
