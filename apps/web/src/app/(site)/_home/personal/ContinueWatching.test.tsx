// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import type { UpNextItem } from '@tvseri.es/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { HomeSyncNote } from '@/lib/home/syncNote';
import MarkingProvider from '@/lib/marking/MarkingProvider';

import ContinueWatching from './ContinueWatching';
import SyncNoteLink from './SyncNoteLink';

const { culmination, live } = vi.hoisted(() => ({
  culmination: vi.fn<(seriesId: number) => number | null>(() => null),
  live: vi.fn<(items: ReadonlyArray<UpNextItem>) => ReadonlyArray<UpNextItem>>(
    (items) => items,
  ),
}));
vi.mock('@/lib/marking/useCulmination', () => ({
  default: (seriesId: number) => culmination(seriesId),
}));
vi.mock(import('@/lib/marking/hooks'), async (importOriginal) => ({
  ...(await importOriginal()),
  useLiveUpNext: (items: ReadonlyArray<UpNextItem>) => live(items),
}));
// TileLink prefetches on intent
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ prefetch: () => {} }),
}));

// Thu 12 Nov 2026, 15:00 UTC
const NOW = Date.UTC(2026, 10, 12, 15);

const show = (seriesId: number, title: string): UpNextItem => ({
  airDate: '2019-05-10',
  code: 'S01E06',
  episode: 6,
  episodeTitle: 'Finale',
  isLatest: false,
  lastWatchedAt: NOW - 86_400_000,
  lastWatchedCode: 'S01E05',
  nextSeasonTba: false,
  nextToAir: null,
  posterImage: '',
  runtime: 33,
  season: 1,
  seasonFinale: true,
  seasonTotal: 6,
  seasonWatched: 5,
  seriesId,
  slug: title.toLowerCase().replaceAll(' ', '-'),
  timeLeftMinutes: 33,
  title,
  toWatch: 1,
});

const bear = show(1, 'The Bear');
const dark = show(2, 'Dark');
const silo = show(3, 'Silo');

const row = (
  items: ReadonlyArray<UpNextItem>,
  syncNote: HomeSyncNote | null = null,
) => (
  <MarkingProvider>
    <ContinueWatching
      count={items.length}
      first={null}
      items={items}
      now={NOW}
      syncNote={syncNote ? <SyncNoteLink note={syncNote} /> : null}
      username="nina"
    />
  </MarkingProvider>
);

const lane = () => screen.getByRole('region', { name: /In progress/ });

/** Text a screen reader reads: the rolling count's drawn digits are hidden */
const SPOKEN = { ignore: '[aria-hidden="true"], [aria-hidden="true"] *' };

describe('Continue watching’s In progress lane', () => {
  afterEach(cleanup);

  it('holds its head and the rows after the tile’s show; the phone’s profile link with the count sits under it', () => {
    live.mockImplementation((items) => items);
    render(row([bear, dark, silo]));

    expect(
      within(lane()).getByRole('heading', { name: 'In progress' }),
    ).toBeTruthy();
    expect(within(lane()).queryByText('The Bear')).toBe(null);
    expect(within(lane()).getByText('Dark')).toBeTruthy();
    expect(within(lane()).getByText('Silo')).toBeTruthy();

    // the lane counts the rows it lists; the profile link keeps the total
    expect(within(lane()).getByText('2', SPOKEN)).toBeTruthy();
    const profile = screen.getByRole('link', {
      name: 'Your profile · 3 in progress',
    });
    expect(profile.getAttribute('href')).toBe('/u/nina');
    expect(lane().contains(profile)).toBe(false);
  });

  // The rows' posters opened nothing, unlike every other poster on the site
  it('opens a row’s show from its poster and its title, one tab stop per row, the ⋯ beside them', () => {
    live.mockImplementation((items) => items);
    render(row([bear, dark, silo]));

    const links = within(lane()).getAllByRole('link', { name: 'Dark' });
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/2/dark',
      '/2/dark',
    ]);
    expect(links.filter((link) => link.tabIndex === -1)).toHaveLength(1);
    const remote = within(lane()).getAllByRole('button', { name: /Dark/ });
    expect(remote.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(remote.some((button) => link.contains(button))).toBe(false);
    }
  });

  // its height beside the tile is `laneStretches`'s (continueLayout.test.ts)
  it('lists three rows at most, the count keeping every one after the tile’s', () => {
    live.mockImplementation((items) => items);
    render(row([bear, dark, silo, show(4, 'Ozark'), show(5, 'Fargo')]));

    expect(within(lane()).getByText('Ozark')).toBeTruthy();
    expect(within(lane()).queryByText('Fargo')).toBe(null);
    expect(within(lane()).getByText('4', SPOKEN)).toBeTruthy();
  });

  it('draws no lane with one show: the phone’s profile link alone', () => {
    live.mockImplementation((items) => items);
    render(row([bear]));

    expect(screen.queryByRole('region', { name: /In progress/ })).toBe(null);
    expect(
      screen.getAllByRole('link', { name: 'Your profile' }).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: /in progress/ })).toBe(null);
  });
});

describe('Continue watching after your mark finishes the show on the tile', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    culmination.mockReturnValue(null);
    live.mockImplementation((items) => items);
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('holds the finished show a beat, the next one staying in the lane until it takes the tile', () => {
    const { rerender } = render(row([bear, dark, silo]));
    culmination.mockImplementation((id) => (id === 1 ? 5 : null));
    live.mockImplementation(() => [dark, silo]);
    rerender(row([bear, dark, silo]));

    expect(within(lane()).queryByText('The Bear')).toBe(null);
    expect(within(lane()).getByText('Dark')).toBeTruthy();

    act(() => vi.advanceTimersByTime(500));
    expect(within(lane()).queryByText('Dark')).toBe(null);
    expect(within(lane()).getByText('Silo')).toBeTruthy();
  });
});

describe('Continue watching’s sync note and synced lane meta', () => {
  afterEach(cleanup);

  it('draws the sync note link in the title row for problems and synced episodes', () => {
    live.mockImplementation((items) => items);
    const { rerender } = render(
      row([bear], {
        href: '/settings/connected-apps?app=bbc',
        kind: 'problem',
        problem: 'sync-stopped',
        serviceName: 'BBC iPlayer',
        tone: 'need',
      }),
    );

    const headerLink = screen
      .getByRole('heading', { name: 'Continue watching' })
      .parentElement?.querySelector('a[data-slot="sync-note"]');
    expect(headerLink?.getAttribute('href')).toBe(
      '/settings/connected-apps?app=bbc',
    );
    expect(headerLink?.textContent).toContain('BBC iPlayer sync stopped');

    rerender(
      row([bear], {
        href: '/settings/connected-apps?app=netflix',
        kind: 'synced-and-review',
        reviewTotal: 1,
        serviceNames: 'Netflix and Prime Video',
        tone: 'calm',
        writtenTotal: 8,
      }),
    );
    expect(headerLink?.getAttribute('href')).toBe(
      '/settings/connected-apps?app=netflix',
    );
    expect(headerLink?.textContent).toContain('8 episodes');
    expect(headerLink?.textContent).toContain('Netflix and Prime Video');
    expect(headerLink?.textContent).toContain('1 to review');
  });

  it('falls back to the standalone sync note when Continue watching catches up', () => {
    live.mockImplementation(() => []);
    const { container } = render(
      row([], {
        href: '/u/nina/history?from=netflix-sync',
        kind: 'synced',
        serviceNames: 'Netflix',
        tone: 'calm',
        writtenTotal: 2,
      }),
    );

    const standalone = container.querySelector(
      '[data-slot="continue-sync-only"]',
    );
    expect(standalone).toBeTruthy();
    const link = standalone?.querySelector('a[data-slot="sync-note"]');
    expect(link?.getAttribute('href')).toBe(
      '/u/nina/history?from=netflix-sync',
    );
  });

  it('shows the synced source caption on In progress lane rows only within 7 days', () => {
    live.mockImplementation((items) => items);
    render(
      row([
        bear,
        { ...dark, lastWatchedSource: 'netflix-sync' },
        {
          ...silo,
          lastWatchedAt: NOW - 8 * 86_400_000,
          lastWatchedSource: 'prime-sync',
        },
      ]),
    );

    expect(
      within(lane()).getByText('S01E05 · Netflix, last night'),
    ).toBeTruthy();
    expect(within(lane()).queryByText(/Prime Video/)).toBeNull();
  });
});
