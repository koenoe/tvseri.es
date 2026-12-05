// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { useSetAsideShows, useSnoozedShows } from './hooks';
import MarkingProvider, { useMarkingStoreApi } from './MarkingProvider';
import type { SeriesSeed } from './types';

const wrapper = ({ children }: Readonly<{ children: ReactNode }>) => (
  <MarkingProvider>{children}</MarkingProvider>
);

const HOUR = 3_600_000;

const snoozedSeed = (snoozedUntil: number): SeriesSeed => ({
  fetchedAt: 1,
  over: false,
  seasons: [{ airedEpisodeCount: 3, episodeCount: 3, seasonNumber: 1 }],
  seriesId: 7,
  status: {
    isFavorited: false,
    isWatchlisted: false,
    prefs: {
      firstTrackingAnsweredAt: null,
      neverAskBefore: false,
      paused: 'snooze',
      skipped: [],
      snoozedUntil,
    },
  },
  watched: [],
});

describe('useSetAsideShows: a snooze takes the series out of the "watch this now" lanes', () => {
  const setAsideAfterSeeding = (snoozedUntil: number) => {
    const { result } = renderHook(
      () => ({
        setAside: useSetAsideShows([{ seriesId: 7 }]),
        store: useMarkingStoreApi(),
      }),
      { wrapper },
    );
    act(() => {
      result.current.store.getState().seed(snoozedSeed(snoozedUntil), 'seven');
    });
    return result.current.setAside;
  };

  it('while the snooze runs', () => {
    expect(setAsideAfterSeeding(Date.now() + HOUR).has(7)).toBe(true);
  });

  it('not once it has run out', () => {
    expect(setAsideAfterSeeding(Date.now() - HOUR).has(7)).toBe(false);
  });
});

describe('useSnoozedShows: what the Library reads to move a snoozed tile', () => {
  const snoozedAfterSeeding = (snoozedUntil: number) => {
    const { result } = renderHook(
      () => ({ snoozed: useSnoozedShows(), store: useMarkingStoreApi() }),
      { wrapper },
    );
    expect(result.current.snoozed).toEqual({});
    act(() => {
      result.current.store.getState().seed(snoozedSeed(snoozedUntil), 'seven');
    });
    return result.current.snoozed;
  };

  it('a seeded series is snoozed while the snooze runs, and not once it ran out', () => {
    expect(snoozedAfterSeeding(Date.now() + HOUR)).toEqual({ 7: true });
    expect(snoozedAfterSeeding(Date.now() - HOUR)).toEqual({ 7: false });
  });
});
