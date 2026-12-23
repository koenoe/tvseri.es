// @vitest-environment jsdom

import { render as baseRender, screen, within } from '@testing-library/react';
import type { NewRelease, TvSeries } from '@tvseri.es/schemas';
import { type ReactElement, useLayoutEffect } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import MarkingProvider, {
  useMarkingStoreApi,
} from '@/lib/marking/MarkingProvider';
import { RELEASE_POSTER } from './layout';
import NewThisWeekRow, { NewThisWeekSkeleton } from './NewThisWeekRow';
import ReleaseTile from './ReleaseTile';

// TileLink prefetches on intent; the arrows and Back restore read the router
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ prefetch: () => {} }),
}));

// The arrows measure the rail (globals are unstubbed after each test)
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      disconnect() {}
      observe() {}
      unobserve() {}
    },
  );
});

const TMDB = 'https://image.tmdb.org/t/p';

/** The tiles' Watched labels read the viewer's library (root layout) */
const render = (ui: ReactElement) =>
  baseRender(ui, { wrapper: MarkingProvider });

function Watched({ ids }: Readonly<{ ids: ReadonlyArray<number> }>) {
  const store = useMarkingStoreApi();
  useLayoutEffect(() => {
    store.getState().setLibrary({
      ids: { favorites: [], inProgress: [], watched: ids, watchlist: [] },
      status: 'ready',
    });
  }, [store, ids]);
  return null;
}

const release = (
  id: number,
  title: string,
  fields: Partial<NewRelease> = {},
  series: Partial<TvSeries> = {},
): NewRelease => ({
  episodes: { out: 2, total: 8 },
  network: 'Apple TV',
  seasonNumber: 1,
  series: {
    backdropImage: `${TMDB}/w1280/b${id}.jpg`,
    firstAirDate: '2026-11-09',
    genres: [{ id: 10765, name: 'Sci-Fi & Fantasy', slug: 'sci-fi-fantasy' }],
    id,
    posterImage: `${TMDB}/w342/p${id}.jpg`,
    slug: title.toLowerCase().replace(/\W+/g, '-'),
    title,
    titleTreatmentImage: `${TMDB}/w500/l${id}.png`,
    ...series,
  } as TvSeries,
  ...fields,
});

const ITEMS: ReadonlyArray<NewRelease> = [
  release(1, 'Pluribus'),
  release(2, 'Silo', { seasonNumber: 3 }),
  release(3, 'Paradise'),
  release(4, 'The Penguin'),
];

describe('ReleaseTile', () => {
  it('is one link to the series, its logo and its facts inside it', () => {
    render(<ReleaseTile release={ITEMS[0]!} />);
    const link = screen.getByRole('link', { name: /^Pluribus/ });
    expect(link.getAttribute('href')).toBe('/1/pluribus');
    expect(within(link).getByRole('img', { name: 'Pluribus' })).toBeTruthy();
    // what → where → how much, so how much drops first
    expect(link.textContent).toMatch(/Sci-Fi & Fantasy, Apple TV, 2 of 8 out$/);
  });

  it('writes the title when there is no logo', () => {
    render(
      <ReleaseTile
        release={release(5, 'Sneaky Pete', {}, { titleTreatmentImage: '' })}
      />,
    );
    expect(screen.queryByRole('img', { name: 'Sneaky Pete' })).toBeNull();
    expect(
      within(screen.getByRole('link')).getByText('Sneaky Pete'),
    ).toBeTruthy();
  });

  it('names the season of a series that returns', () => {
    render(<ReleaseTile release={ITEMS[1]!} />);
    expect(screen.getByText('Season 3')).toBeTruthy();
    expect(screen.queryByText('2 of 8 out')).toBeNull();
  });

  it('leaves out a fact it doesn’t have (an answer from before the API sent them)', () => {
    render(
      <ReleaseTile
        release={release(6, 'Task', {
          episodes: undefined,
          network: undefined,
        })}
      />,
    );
    expect(screen.getByRole('link').textContent).toMatch(/Sci-Fi & Fantasy$/);
  });

  it('shades the picture in its own colour', () => {
    const { container } = render(
      <ReleaseTile
        release={release(7, 'Task', {}, { backdropColor: '#3a2210' })}
      />,
    );
    expect(
      container.querySelector('[style*="--picture-shade"]'),
    ).not.toBeNull();
  });
});

describe('NewThisWeekRow', () => {
  it('labels what the viewer watched, as other rows', () => {
    render(
      <>
        <Watched ids={[1, 3]} />
        <NewThisWeekRow items={ITEMS} />
      </>,
    );
    expect(screen.getAllByText('Watched')).toHaveLength(2);
  });

  it('is a row named "New this week", every tile the same', () => {
    render(<NewThisWeekRow items={ITEMS} />);
    const region = screen.getByRole('region', { name: 'New this week' });
    expect(region.getAttribute('data-slot')).toBe('new-this-week');
    const links = within(screen.getByRole('list')).getAllByRole('link');
    expect(links).toHaveLength(4);
    expect(new Set(links.map((link) => link.className)).size).toBe(1);
  });

  it('holds the row’s place while it loads: tiles with a poster and two lines', () => {
    const { container } = render(<NewThisWeekSkeleton />);
    const region = screen.getByRole('region', { name: 'New this week' });
    expect(region.getAttribute('aria-busy')).toBe('true');
    expect(region.getAttribute('data-placeholder')).toBe('new-this-week');
    expect(container.querySelectorAll('.animate-ghost')).toHaveLength(1);
    expect(
      region.querySelector(`.${RELEASE_POSTER.split(' ')[1]}`),
    ).not.toBeNull();
  });
});
