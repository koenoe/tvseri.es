// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  showToast,
  ensureSeries,
  marking,
  storeState,
  tilesMock,
  writeFor,
  applyAnswer,
} = vi.hoisted(() => ({
  applyAnswer: vi.fn(),
  ensureSeries: vi.fn(),
  marking: {
    markSeen: vi.fn(),
    markUpTo: vi.fn(),
    stopAt: vi.fn(),
    toggleList: vi.fn(),
    unmarkScope: vi.fn(),
  },
  showToast: vi.fn(),
  storeState: { series: {} as Record<number, { view: unknown }> },
  tilesMock: {
    clearProvisional: vi.fn(),
    markRemoved: vi.fn(),
    setProvisional: vi.fn().mockReturnValue(42),
  },
  writeFor: vi.fn(),
}));

vi.mock('@/components/ui/toast/showToast', () => ({ showToast }));
vi.mock('@/lib/marking/ensureSeries', () => ({ ensureSeries }));
vi.mock('@/lib/marking/MarkingProvider', () => ({
  useMarkingStoreApi: () => ({ getState: () => storeState }),
}));
vi.mock('@/lib/marking/useMarking', () => ({ default: () => marking }));
vi.mock('./TilesContext', () => ({ useTiles: () => tilesMock }));
vi.mock('@/lib/welcome/answers', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/welcome/answers')>();
  return {
    ...actual,
    applyAnswer,
    writeFor,
  };
});

import useAnswer from './useAnswer';

const TILE = { seriesId: 1396, title: 'Breaking Bad' };

beforeEach(() => {
  showToast.mockReset();
  ensureSeries.mockReset();
  applyAnswer.mockReset();
  writeFor.mockReset();
  tilesMock.clearProvisional.mockReset();
  tilesMock.markRemoved.mockReset();
  tilesMock.setProvisional.mockReset().mockReturnValue(42);
  storeState.series = {};
});

describe('useAnswer', () => {
  it('rolls back its provisional state when ensureSeries fails', async () => {
    ensureSeries.mockResolvedValue(false);
    const { result } = renderHook(() => useAnswer());

    await act(async () => {
      await result.current(TILE, { kind: 'seenAll' });
    });

    expect(tilesMock.clearProvisional).toHaveBeenCalledWith(1396, 42);
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'error' }),
    );
    expect(applyAnswer).not.toHaveBeenCalled();
  });

  it('marks nothing removed when a remove fails to seed', async () => {
    ensureSeries.mockResolvedValue(false);
    const { result } = renderHook(() => useAnswer());

    await act(async () => {
      await result.current(TILE, { kind: 'remove' });
    });

    expect(tilesMock.markRemoved).not.toHaveBeenCalled();
    expect(tilesMock.clearProvisional).toHaveBeenCalledWith(1396, 42);
  });

  it('applies write and marks removed on successful remove', async () => {
    storeState.series[1396] = { view: { seriesId: 1396 } };
    ensureSeries.mockResolvedValue(true);
    const write = { kind: 'unmarkAll' };
    writeFor.mockReturnValue(write);
    const { result } = renderHook(() => useAnswer());

    await act(async () => {
      await result.current(TILE, { kind: 'remove' });
    });

    expect(tilesMock.markRemoved).toHaveBeenCalledTimes(1);
    expect(applyAnswer).toHaveBeenCalledWith(
      marking,
      1396,
      'Breaking Bad',
      write,
    );
    expect(tilesMock.clearProvisional).toHaveBeenCalledWith(1396, 42);
  });

  // Owner decision 16 Dec: the Watched step is history
  it('shows a stop at once as Stopped, before the series has seeded', async () => {
    ensureSeries.mockResolvedValue(false);
    const { result } = renderHook(() => useAnswer());

    await act(async () => {
      await result.current(TILE, {
        kind: 'stopAt',
        ref: { episodeNumber: 5, seasonNumber: 1 },
      });
    });

    expect(tilesMock.setProvisional).toHaveBeenCalledWith(1396, {
      kind: 'stopped',
      label: 'Stopped after S01E05',
    });
  });
});
