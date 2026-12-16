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
    onNextUndo: vi.fn(),
    toggleList: vi.fn(),
    unmarkScope: vi.fn(),
  },
  showToast: vi.fn(),
  storeState: { series: {} as Record<number, { view: unknown }> },
  tilesMock: {
    clearProvisional: vi.fn(),
    markedHere: vi.fn(),
    markRemoved: vi.fn(),
    seenHere: new Set<number>(),
    setProvisional: vi.fn().mockReturnValue(42),
    unmarkHere: vi.fn(),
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
  marking.onNextUndo.mockReset();
  tilesMock.clearProvisional.mockReset();
  tilesMock.markedHere.mockReset();
  tilesMock.markRemoved.mockReset();
  tilesMock.setProvisional.mockReset().mockReturnValue(42);
  tilesMock.unmarkHere.mockReset();
  tilesMock.seenHere = new Set<number>();
  storeState.series = {};
});

describe('useAnswer', () => {
  it('rolls back markedHere and provisional state when ensureSeries fails on add', async () => {
    ensureSeries.mockResolvedValue(false);
    const { result } = renderHook(() => useAnswer());

    await act(async () => {
      await result.current(TILE, { kind: 'seenAll' }, 'watched');
    });

    expect(tilesMock.markedHere).toHaveBeenCalledWith(1396);
    expect(tilesMock.unmarkHere).toHaveBeenCalledWith(1396);
    expect(tilesMock.clearProvisional).toHaveBeenCalledWith(1396, 42);
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ tone: 'error' }),
    );
    expect(applyAnswer).not.toHaveBeenCalled();
  });

  it('rolls back removedHere when ensureSeries fails on remove', async () => {
    tilesMock.seenHere = new Set([1396]);
    ensureSeries.mockResolvedValue(false);
    const { result } = renderHook(() => useAnswer());

    await act(async () => {
      await result.current(TILE, { kind: 'remove' }, 'watched');
    });

    expect(tilesMock.unmarkHere).toHaveBeenCalledWith(1396);
    expect(tilesMock.markedHere).toHaveBeenCalledWith(1396);
    expect(tilesMock.markRemoved).not.toHaveBeenCalled();
    expect(tilesMock.clearProvisional).toHaveBeenCalledWith(1396, 42);
  });

  it('applies write and marks removed on successful remove', async () => {
    tilesMock.seenHere = new Set([1396]);
    storeState.series[1396] = { view: { seriesId: 1396 } };
    ensureSeries.mockResolvedValue(true);
    const write = { kind: 'unmarkAll' };
    writeFor.mockReturnValue(write);
    const { result } = renderHook(() => useAnswer());

    await act(async () => {
      await result.current(TILE, { kind: 'remove' }, 'watched');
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

  /** A series marked on Watched, answered again on Watching, moves there (iOS's `apply(_:to:in:)`) */
  it('moves a series marked on Watched to Watching when it is answered there', async () => {
    tilesMock.seenHere = new Set([1396]);
    storeState.series[1396] = { view: { seriesId: 1396 } };
    ensureSeries.mockResolvedValue(true);
    writeFor.mockReturnValue({ kind: 'markUpTo' });
    const { result } = renderHook(() => useAnswer());

    await act(async () => {
      await result.current(TILE, { kind: 'started' }, 'watching');
    });

    expect(tilesMock.unmarkHere).toHaveBeenCalledWith(1396);
    expect(tilesMock.markedHere).not.toHaveBeenCalled();
  });

  it('puts a series back on Watched when its Watching answer fails to seed', async () => {
    tilesMock.seenHere = new Set([1396]);
    ensureSeries.mockResolvedValue(false);
    const { result } = renderHook(() => useAnswer());

    await act(async () => {
      await result.current(TILE, { kind: 'started' }, 'watching');
    });

    expect(tilesMock.unmarkHere).toHaveBeenCalledWith(1396);
    expect(tilesMock.markedHere).toHaveBeenCalledWith(1396);
  });

  /** The toast's Undo puts back where the series was picked, with its marks */
  describe('Undo', () => {
    const answer = async (
      step: 'watched' | 'watching',
      kind: 'seenAll' | 'started',
    ) => {
      storeState.series[1396] = { view: { seriesId: 1396 } };
      ensureSeries.mockResolvedValue(true);
      writeFor.mockReturnValue({ kind: 'markSeen' });
      const { result } = renderHook(() => useAnswer());
      await act(async () => {
        await result.current(TILE, { kind }, step);
      });
      const putBack = marking.onNextUndo.mock.calls.at(-1);
      expect(putBack?.[0]).toBe(1396);
      return putBack?.[1] as (() => void) | null;
    };

    it('takes a series picked on Watched off it again', async () => {
      const putBack = await answer('watched', 'seenAll');
      tilesMock.unmarkHere.mockReset();
      putBack?.();
      expect(tilesMock.unmarkHere).toHaveBeenCalledWith(1396);
    });

    it('puts a series answered on Watching back on Watched', async () => {
      tilesMock.seenHere = new Set([1396]);
      const putBack = await answer('watching', 'started');
      tilesMock.markedHere.mockReset();
      putBack?.();
      expect(tilesMock.markedHere).toHaveBeenCalledWith(1396);
    });

    it('puts nothing back when the answer left where it was picked alone', async () => {
      expect(await answer('watching', 'started')).toBeNull();
    });
  });
});
