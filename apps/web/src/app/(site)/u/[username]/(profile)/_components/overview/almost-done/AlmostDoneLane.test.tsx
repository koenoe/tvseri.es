// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import type { AlmostDoneItem } from '@tvseri.es/schemas';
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

import AlmostDoneLane from './AlmostDoneLane';

/** A season of 6 with E05 and E06 to go */
const item = (seriesId: number, title: string): AlmostDoneItem => ({
  code: 'S01E05',
  posterImage: '',
  season: 1,
  seasonTotal: 6,
  seriesId,
  slug: title.toLowerCase(),
  timeLeftMinutes: 95,
  title,
  toGo: 2,
  unwatchedEpisodes: [5, 6],
});

const ROWS = [
  {
    item: item(1, 'Andor'),
    // its Up next item: season 1 all out, its six aired, their minutes
    proof: {
      allOutSeasons: [1],
      season: { airedCount: 6, episodeCount: 6, seasonNumber: 1 },
      seasonRuntimes: [40, 40, 40, 40, 50, 45],
    },
  },
  { item: item(2, 'Severance') },
];

let store: MarkingStoreApi | null = null;
function GrabStore() {
  store = useMarkingStoreApi();
  return null;
}

/** The show seeded with E01–E04 watched, then `episodes` marked from this tab */
const mark = (seriesId: number, episodes: ReadonlyArray<number>) =>
  act(() => {
    const state = store?.getState();
    state?.seed(
      {
        fetchedAt: 1,
        over: false,
        seasons: [{ airedEpisodeCount: 6, episodeCount: 6, seasonNumber: 1 }],
        seriesId,
        watched: [1, 2, 3, 4].map((episodeNumber) => ({
          episodeNumber,
          runtime: 40,
          seasonNumber: 1,
          watchedAt: 1000,
        })),
      },
      `seed-${seriesId}-${episodes.join()}`,
    );
    state?.begin(seriesId, {
      kind: 'mark',
      records: Object.fromEntries(
        episodes.map((episode) => [
          `S01E0${episode}`,
          { runtime: 0, watchedAt: 2000 },
        ]),
      ),
    });
  });

// the eye's burst as a finished season's row folds out (none in jsdom)
beforeAll(() => {
  HTMLElement.prototype.animate = vi.fn(() => ({
    cancel: () => {},
  })) as unknown as HTMLElement['animate'];
});

afterEach(cleanup);

function setup() {
  const link = <a href="/u/nina/library/watching">All in progress</a>;
  render(
    <MarkingProvider>
      <MotionProvider>
        <GrabStore />
        <AlmostDoneLane
          empty={<p>No finish line in sight</p>}
          id="almost-done"
          link={link}
          rows={ROWS}
        />
      </MotionProvider>
    </MarkingProvider>,
  );
  return screen.getByRole('region', { name: 'Almost done' });
}

/** The number the count pill reads out (the drawn digits roll beside it) */
const SAID = { selector: '.sr-only' };

describe('AlmostDoneLane', () => {
  it('moves a row on to the next episode after a mark', () => {
    const lane = setup();
    expect(within(lane).getByText('2', SAID)).toBeTruthy();
    expect(
      within(lane).getByRole('button', {
        name: 'Mark Andor S01E05 as watched',
      }),
    ).toBeTruthy();

    mark(1, [5]);

    // the eye, the code, "1 to go", the segments and the time move on
    expect(
      within(lane).getByRole('button', {
        name: 'Mark Andor S01E06 as watched',
      }),
    ).toBeTruthy();
    expect(within(lane).getAllByText('1 to go').length).toBeGreaterThan(0);
    expect(within(lane).getByLabelText('5 of 6 episodes watched')).toBeTruthy();
    expect(within(lane).getByText('45m')).toBeTruthy();
    // the show is still almost done: the count stays
    expect(within(lane).getByText('2', SAID)).toBeTruthy();
  });

  it('takes a finished season out and counts the rest', () => {
    const lane = setup();
    mark(1, [5, 6]);
    expect(within(lane).getByText('1', SAID)).toBeTruthy();
  });

  it('swaps in its empty state once the last row has gone', async () => {
    const lane = setup();
    mark(1, [5, 6]);
    mark(2, [5, 6]);
    await vi.waitFor(
      () =>
        expect(within(lane).getByText('No finish line in sight')).toBeTruthy(),
      { timeout: 3000 },
    );
    expect(within(lane).queryByRole('button', { name: /Mark/ })).toBeNull();
  });
});
