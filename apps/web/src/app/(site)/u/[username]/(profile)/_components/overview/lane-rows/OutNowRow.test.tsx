// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import type { OutNowItem } from '@tvseri.es/schemas';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

// TileLink prefetches on intent
vi.mock('next/navigation', () => ({
  usePathname: () => '/u/nina',
  useRouter: () => ({ prefetch: () => {} }),
}));

import MarkingProvider, {
  useMarkingStoreApi,
} from '@/lib/marking/MarkingProvider';
import type { MarkingStoreApi } from '@/lib/marking/store';

import OutNowRow from './OutNowRow';

/** Season 2 complete: 7 of its 8 episodes waiting, E01 seen */
const season: OutNowItem = {
  airDate: '2026-11-20',
  episodes: 7,
  kind: 'season-complete',
  posterImage: '',
  runtimeMinutes: 401,
  season: 2,
  seriesId: 1,
  slug: 'this-city-is-ours',
  title: 'This City Is Ours',
};

let store: MarkingStoreApi | null = null;
function GrabStore() {
  store = useMarkingStoreApi();
  return null;
}

// the eye's burst, which plays when it turns on (none in jsdom)
const animate = vi.fn(() => ({ cancel: () => {} }));
beforeAll(() => {
  HTMLElement.prototype.animate = animate as unknown as HTMLElement['animate'];
});

afterEach(cleanup);

describe('OutNowRow', () => {
  it('keeps a full season’s eye on an episode still to watch when the show is seeded', () => {
    render(
      <MarkingProvider>
        <GrabStore />
        <OutNowRow item={season} now={Date.UTC(2026, 10, 21)} />
      </MarkingProvider>,
    );
    // what opening the ⋯ does: its Remote seeds the show
    act(() => {
      store?.getState().seed(
        {
          fetchedAt: 1,
          over: false,
          seasons: [
            { airedEpisodeCount: 8, episodeCount: 8, seasonNumber: 1 },
            { airedEpisodeCount: 8, episodeCount: 8, seasonNumber: 2 },
          ],
          seriesId: 1,
          watched: [1, 2, 3, 4, 5, 6, 7, 8]
            .map((episodeNumber) => ({ episodeNumber, seasonNumber: 1 }))
            .concat({ episodeNumber: 1, seasonNumber: 2 })
            .map((ref) => ({ ...ref, runtime: 50, watchedAt: 1000 })),
        },
        'seed',
      );
    });
    const eye = screen.getByRole('button', {
      name: 'Mark This City Is Ours S02E02 as watched',
    });
    expect(eye.getAttribute('aria-pressed')).toBe('false');
    expect(animate).not.toHaveBeenCalled();
  });

  it('says a season all out is complete, as a cancelled one is', () => {
    render(
      <MarkingProvider>
        <OutNowRow item={season} now={Date.UTC(2026, 10, 21)} />
      </MarkingProvider>,
    );
    expect(screen.getByText('Season 2 complete')).toBeTruthy();
    expect(screen.queryByText('Full season')).toBeNull();
  });

  it('says a season cut short by a cancellation is complete, cancelled', () => {
    render(
      <MarkingProvider>
        <OutNowRow
          item={{ ...season, cancelled: true }}
          now={Date.UTC(2026, 10, 21)}
        />
      </MarkingProvider>,
    );
    expect(
      screen.getByText(`Season ${season.season} complete · cancelled`),
    ).toBeTruthy();
  });
});
