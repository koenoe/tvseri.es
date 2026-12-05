// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import type {
  ComingUpItem,
  HeldLaterItem,
  WaitingForItem,
} from '@tvseri.es/schemas';
import { MotionGlobalConfig } from 'motion/react';
import type { ReactNode } from 'react';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/u/alex',
  useRouter: () => ({ prefetch: () => {} }),
}));
vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    ...rest
  }: Readonly<{ children: ReactNode; href: string }>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import MarkingProvider, {
  useMarkingStoreApi,
} from '@/lib/marking/MarkingProvider';
import type { MarkingStoreApi } from '@/lib/marking/store';
import { bingeUrl } from '@/lib/series/airingBingeClient';
import { primeJson } from '@/lib/series/useCachedJson';

import ComingUpRows from './ComingUpRows';

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true;
});
afterAll(() => {
  MotionGlobalConfig.skipAnimations = false;
});
afterEach(cleanup);

const NOW = Date.UTC(2026, 11, 2, 12);
const WEEKLY: ComingUpItem = {
  date: '2026-12-04',
  daysToGo: 2,
  episode: 8,
  kind: 'episode',
  onWatchlist: false,
  posterImage: '',
  provider: null,
  release: 'weekly',
  season: 4,
  seriesId: 153312,
  slug: 'tulsa-king',
  title: 'Tulsa King',
};

const ticket = (seriesId: number, date: string): ComingUpItem => ({
  ...WEEKLY,
  date,
  seriesId,
  title: `Show ${seriesId}`,
});
const BACK: WaitingForItem = {
  daysToGo: 44,
  finishedAt: Date.UTC(2026, 2, 20),
  nextDate: '2027-01-15',
  nextEpisode: 1,
  nextSeason: 5,
  posterImage: '',
  seriesId: 1,
  slug: 'mayor',
  state: 'dated',
  title: 'Mayor of Kingstown',
};
const HELD: HeldLaterItem = {
  count: 15,
  date: '2027-01-10',
  posterImage: '',
  season: 3,
  seriesId: 2,
  since: NOW - 86_400_000,
  slug: 'the-pitt',
  starts: '2027-01-07',
  title: 'The Pitt',
};

let store: MarkingStoreApi | null = null;
function GrabStore() {
  store = useMarkingStoreApi();
  return null;
}

describe('ComingUpRows', () => {
  it('B on a tile here swaps the weekly ticket for the binge day’s; Undo brings it back', () => {
    primeJson(bingeUrl(153312), { count: 10, date: '2026-12-18', season: 4 });
    render(
      <MarkingProvider>
        <GrabStore />
        <ComingUpRows finished={[]} held={[]} items={[WEEKLY]} now={NOW} />
      </MarkingProvider>,
    );
    expect(screen.getByText('S04E08')).toBeTruthy();
    const prefs = (
      waitSeason: { at: number; season: number; until: string } | null,
    ) => ({
      firstTrackingAnsweredAt: null,
      neverAskBefore: false,
      skipped: [],
      waitSeason,
    });
    act(() => {
      store?.getState().seed(
        {
          fetchedAt: 1,
          over: false,
          seasons: [
            { airedEpisodeCount: 7, episodeCount: 10, seasonNumber: 4 },
          ],
          seriesId: 153312,
          status: {
            isFavorited: false,
            isWatchlisted: false,
            prefs: prefs(null),
          },
          watched: [],
        },
        'seed',
      );
    });
    let id = 0;
    act(() => {
      id =
        store?.getState().begin(153312, {
          kind: 'prefs',
          patch: { waitSeason: { at: 1, season: 4, until: '2026-12-18' } },
        }) ?? 0;
    });
    expect(screen.getByText('All 10 out')).toBeTruthy();
    expect(screen.getByText('Waiting to binge')).toBeTruthy();
    act(() => {
      store?.getState().fail(153312, id);
    });
    expect(screen.queryByText('All 10 out')).toBeNull();
    expect(screen.getByText('S04E08')).toBeTruthy();
  });

  it('lists Later under the tickets, past a quiet divider, under one cap', () => {
    render(
      <MarkingProvider>
        <ComingUpRows
          finished={[BACK]}
          held={[HELD]}
          items={[ticket(10, '2026-12-04'), ticket(11, '2026-12-06')]}
          now={NOW}
        />
      </MarkingProvider>,
    );
    expect(screen.getByRole('separator', { name: 'Later' })).toBeTruthy();
    const titles = screen
      .getAllByRole('link')
      .map((link) => link.textContent ?? '');
    expect(titles[2]).toContain('The Pitt');
    expect(titles[3]).toContain('Mayor of Kingstown');
    expect(screen.queryByRole('button', { name: /Show all/ })).toBeNull();
  });

  it('flashes no row the server drew, finished or held', () => {
    const { container } = render(
      <MarkingProvider>
        <ComingUpRows
          finished={[BACK]}
          held={[HELD]}
          items={[ticket(10, '2026-12-04')]}
          now={NOW}
        />
      </MarkingProvider>,
    );
    expect(container.querySelectorAll('.ring-white')).toHaveLength(0);
  });

  it('counts tickets and Later rows together in Show all', () => {
    const tickets = [4, 5, 6, 7].map((day) =>
      ticket(20 + day, `2026-12-0${day}`),
    );
    render(
      <MarkingProvider>
        <ComingUpRows
          finished={[BACK]}
          held={[HELD]}
          items={tickets}
          now={NOW}
        />
      </MarkingProvider>,
    );
    expect(screen.getByRole('button', { name: 'Show all 6' })).toBeTruthy();
    // behind the cap with its rows
    expect(screen.queryByRole('separator', { name: 'Later' })).toBeNull();
  });

  it('draws no divider when only Later rows are left', () => {
    render(
      <MarkingProvider>
        <ComingUpRows finished={[BACK]} held={[]} items={[]} now={NOW} />
      </MarkingProvider>,
    );
    expect(screen.getByText('Mayor of Kingstown')).toBeTruthy();
    expect(screen.queryByRole('separator')).toBeNull();
  });

  it('B on a tile with the binge day past 30 days moves the show to Later', () => {
    // its own show: the cached binge day outlives a test
    const far = { ...WEEKLY, seriesId: 99 };
    primeJson(bingeUrl(99), { count: 10, date: '2027-02-01', season: 4 });
    render(
      <MarkingProvider>
        <GrabStore />
        <ComingUpRows finished={[]} held={[]} items={[far]} now={NOW} />
      </MarkingProvider>,
    );
    act(() => {
      store?.getState().seed(
        {
          fetchedAt: 1,
          over: false,
          seasons: [
            { airedEpisodeCount: 7, episodeCount: 10, seasonNumber: 4 },
          ],
          seriesId: 99,
          status: {
            isFavorited: false,
            isWatchlisted: false,
            prefs: {
              firstTrackingAnsweredAt: null,
              neverAskBefore: false,
              skipped: [],
              waitSeason: null,
            },
          },
          watched: [],
        },
        'seed',
      );
    });
    act(() => {
      store?.getState().begin(99, {
        kind: 'prefs',
        patch: { waitSeason: { at: NOW, season: 4, until: '2027-02-01' } },
      });
    });
    expect(screen.queryByText('S04E08')).toBeNull();
    const row = screen.getByText('Waiting to binge · all 10 out Feb 1, 2027');
    // it arrived here: one flash round it
    expect(
      row.closest('.relative')?.querySelectorAll('.ring-white'),
    ).toHaveLength(1);
  });
});
