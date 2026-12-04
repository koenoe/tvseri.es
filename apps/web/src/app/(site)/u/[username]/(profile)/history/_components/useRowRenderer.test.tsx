// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import type { LibraryIds } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import MarkingProvider, {
  useMarkingStoreApi,
} from '@/lib/marking/MarkingProvider';
import type { DiaryMonth, DiaryRow } from '@/lib/profile/diary';

import useRowRenderer from './useRowRenderer';

const row = (day: string, seriesId: number): DiaryRow => ({
  bulk: false,
  countText: null,
  episodes: [],
  key: `${day}:${seriesId}`,
  poster: null,
  range: 'S01E01',
  runtime: 30,
  season: 1,
  seriesId,
  show: `Show ${seriesId}`,
  slug: `show-${seriesId}`,
  tag: null,
  title: null,
});

const month = (key: string, rows: ReadonlyArray<DiaryRow>): DiaryMonth => ({
  days: [{ day: 1, key: `${key}-01`, rows, weekday: 'Mon' }],
  key: key as DiaryMonth['key'],
  line: '',
  title: key,
});

const ids = (watched: ReadonlyArray<number>): LibraryIds => ({
  favorites: [],
  inProgress: [],
  watched,
  watchlist: [],
});

const wrapper = ({ children }: Readonly<{ children: ReactNode }>) => (
  <MarkingProvider>{children}</MarkingProvider>
);

const keys = (rows: ReadonlyMap<string, ReadonlySet<string>>) =>
  [...rows.values()].flatMap((set) => [...set]);

describe('useRowRenderer: a visitor’s New to you rows', () => {
  const months = [
    month('2026-11', [row('2026-11-02', 1), row('2026-11-01', 2)]),
  ];

  it('are drawn from the first paint when the server said which shows were new', () => {
    const { result } = renderHook(
      () => useRowRenderer(false, months, { fresh: [1], shown: [1, 2] }),
      { wrapper },
    );
    expect(keys(result.current.newRows)).toEqual(['2026-11-02:1']);
  });

  it('keep the server’s answer once the library loads, and add the shows it never saw', () => {
    const later = [
      ...months,
      month('2026-10', [row('2026-10-01', 3), row('2026-10-02', 4)]),
    ];
    const { result } = renderHook(
      () => {
        const store = useMarkingStoreApi();
        return {
          rows: useRowRenderer(false, later, { fresh: [1], shown: [1, 2] }),
          store,
        };
      },
      { wrapper },
    );
    act(() => {
      // since the page opened: 1 was saved, 4 is already theirs
      result.current.store
        .getState()
        .setLibrary({ ids: ids([1, 4]), status: 'ready' });
    });
    expect(keys(result.current.rows.newRows)).toEqual([
      '2026-11-02:1',
      '2026-10-01:3',
    ]);
  });

  it('wait for the library when the server couldn’t read it', () => {
    const { result } = renderHook(() => useRowRenderer(false, months, null), {
      wrapper,
    });
    expect(keys(result.current.newRows)).toEqual([]);
  });
});
