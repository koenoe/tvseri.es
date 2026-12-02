// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import type { ComingUpItem } from '@tvseri.es/schemas';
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
  usePathname: () => '/u/koen',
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

import ComingUpTickets from './ComingUpTickets';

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

let store: MarkingStoreApi | null = null;
function GrabStore() {
  store = useMarkingStoreApi();
  return null;
}

describe('ComingUpTickets', () => {
  it('B on a tile here swaps the weekly ticket for the binge day’s; Undo brings it back', () => {
    primeJson(bingeUrl(153312), { count: 10, date: '2026-12-18', season: 4 });
    render(
      <MarkingProvider>
        <GrabStore />
        <ComingUpTickets items={[WEEKLY]} now={NOW} />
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
    expect(screen.getByText('Waiting')).toBeTruthy();
    act(() => {
      store?.getState().fail(153312, id);
    });
    expect(screen.queryByText('All 10 out')).toBeNull();
    expect(screen.getByText('S04E08')).toBeTruthy();
  });
});
