// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import type { OutNowItem } from '@tvseri.es/schemas';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

// TileLink prefetches on intent
vi.mock('next/navigation', () => ({
  usePathname: () => '/u/nina',
  useRouter: () => ({ prefetch: () => {}, refresh: () => {} }),
}));

import MotionProvider from '@/components/motion/MotionProvider';
import MarkingProvider, {
  useMarkingStoreApi,
} from '@/lib/marking/MarkingProvider';
import type { MarkingStoreApi } from '@/lib/marking/store';

import OutNowLane from './OutNowLane';

const NOW = Date.UTC(2026, 10, 21, 12);

/** A new episode: S01E08, the latest */
const episode = (seriesId: number, title: string): OutNowItem => ({
  airDate: '2026-11-20',
  code: 'S01E08',
  episode: 8,
  kind: 'episode',
  posterImage: '',
  runtimeMinutes: 50,
  season: 1,
  seriesId,
  slug: title.toLowerCase(),
  title,
});

const ROWS = [{ item: episode(1, 'Andor') }, { item: episode(2, 'Severance') }];

let store: MarkingStoreApi | null = null;
function GrabStore() {
  store = useMarkingStoreApi();
  return null;
}

/** The show seeded with E01–E07 watched, then E08 marked from this tab */
const markLatest = (seriesId: number) =>
  act(() => {
    const state = store?.getState();
    state?.seed(
      {
        fetchedAt: 1,
        over: false,
        seasons: [{ airedEpisodeCount: 8, episodeCount: 8, seasonNumber: 1 }],
        seriesId,
        watched: [1, 2, 3, 4, 5, 6, 7].map((episodeNumber) => ({
          episodeNumber,
          runtime: 50,
          seasonNumber: 1,
          watchedAt: 1000,
        })),
      },
      `seed-${seriesId}`,
    );
    state?.begin(seriesId, {
      kind: 'mark',
      records: { S01E08: { runtime: 0, watchedAt: 2000 } },
    });
  });

// the eye's burst as a watched row folds out (none in jsdom)
beforeAll(() => {
  HTMLElement.prototype.animate = vi.fn(() => ({
    cancel: () => {},
  })) as unknown as HTMLElement['animate'];
});

afterEach(cleanup);

function setup() {
  render(
    <MarkingProvider>
      <MotionProvider>
        <GrabStore />
        <OutNowLane
          empty={<p>Nothing new out</p>}
          id="b-out"
          now={NOW}
          rows={ROWS}
        />
      </MotionProvider>
    </MarkingProvider>,
  );
  return screen.getByRole('region', { name: 'Out now' });
}

/** The number the count pill reads out (the drawn digits roll beside it) */
const SAID = { selector: '.sr-only' };

describe('OutNowLane', () => {
  it('takes a new episode out once it is marked, the count with it', () => {
    const lane = setup();
    expect(within(lane).getByText('2', SAID)).toBeTruthy();
    markLatest(1);
    expect(within(lane).getByText('1', SAID)).toBeTruthy();
  });

  it('swaps in its empty state once the last row has gone', async () => {
    const lane = setup();
    markLatest(1);
    markLatest(2);
    await vi.waitFor(
      () => expect(within(lane).getByText('Nothing new out')).toBeTruthy(),
      { timeout: 3000 },
    );
  });
});
