// @vitest-environment jsdom

import { render, screen, within } from '@testing-library/react';
import type { Premiere, TvSeries } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TileWordmark } from '@/lib/discover/hubTileModel';
import PremieresRow from './PremieresRow';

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

const premiere = (
  id: number,
  title: string,
  fields: Partial<Premiere> = {},
  series: Partial<TvSeries> = {},
): Premiere => ({
  date: '2027-01-14',
  daysAway: 22,
  kind: 'season-premiere',
  seasonNumber: 6,
  series: {
    backdropImage: `${TMDB}/w1280/b${id}.jpg`,
    genres: [{ id: 10764, name: 'Reality', slug: 'reality' }],
    id,
    network: { id: 3353, logo: '', name: 'Peacock' },
    posterImage: `${TMDB}/w342/p${id}.jpg`,
    slug: 'a-slug',
    title,
    titleTreatmentImage: `${TMDB}/w500/l${id}.png`,
    ...series,
  } as TvSeries,
  ...fields,
});

const LEAD = premiere(1, 'The Traitors', { lead: true });
const SMALL = premiere(2, 'Emily in Paris', { daysAway: 1, seasonNumber: 5 });
const TODAY = premiere(3, 'Harry Potter', { daysAway: 0, kind: 'new-series' });

const WORDMARK: TileWordmark = {
  ratio: 3,
  silhouette: true,
  src: `${TMDB}/w500/peacock.png`,
};

const draw = (
  premieres: ReadonlyArray<Premiere>,
  wordmark: TileWordmark | null = WORDMARK,
) => {
  render(<PremieresRow premieres={premieres} wordmark={wordmark} />);
  return screen.getAllByRole('link');
};

/** The picture a ticket is drawn on */
const pictureOf = (ticket: HTMLElement | undefined) =>
  decodeURIComponent(ticket?.querySelector('img')?.src ?? '');

describe('PremieresRow', () => {
  it('is one link per ticket, named by its series, season, day and service', () => {
    const tickets = draw([LEAD, SMALL, TODAY]);
    expect(tickets.map((ticket) => ticket.getAttribute('aria-label'))).toEqual([
      'The Traitors, Season 6 premiere, Thu Jan 14, on Peacock',
      'Emily in Paris, Season 5, Thu Jan 14, on Peacock',
      'Harry Potter, New series, Today, Thu Jan 14, on Peacock',
    ]);
    expect(screen.queryByRole('button', { name: /watchlist/i })).toBeNull();
  });

  it('draws the lead on its backdrop with its logo, facts and wordmark', () => {
    const [lead] = draw([LEAD, SMALL, TODAY]);
    const ticket = within(lead as HTMLElement);
    expect(pictureOf(lead)).toContain('/b1.jpg');
    expect(ticket.getByText('Season 6 premiere')).toBeTruthy();
    expect(ticket.getByText('Reality')).toBeTruthy();
    expect(ticket.getByAltText('The Traitors')).toBeTruthy();
    const images = [...(lead?.querySelectorAll('img') ?? [])];
    expect(images.some(({ src }) => src.includes('peacock.png'))).toBe(true);
    expect(ticket.queryByText('Peacock')).toBeNull();
  });

  it('writes the lead’s service and title where their pictures are missing', () => {
    const [lead] = draw(
      [
        premiere(
          1,
          'The Traitors',
          { lead: true },
          { titleTreatmentImage: undefined },
        ),
      ],
      null,
    );
    const ticket = within(lead as HTMLElement);
    expect(ticket.getByText('Peacock')).toBeTruthy();
    expect(ticket.getByText('The Traitors')).toBeTruthy();
  });

  it('draws a small ticket on its poster, with its season and date alone', () => {
    const [ticket] = draw([SMALL]);
    expect(pictureOf(ticket)).toContain('/p2.jpg');
    expect(ticket?.querySelectorAll('img')).toHaveLength(1);
    expect(ticket?.textContent).toMatch(/^1DaySeason 5(, )?Thu Jan 14$/);
  });

  it('says Today without a number on the day', () => {
    const [ticket] = draw([TODAY]);
    expect(ticket?.textContent).toMatch(/^TodayNew series/);
  });

  it('is an all-small row without a lead', () => {
    const tickets = draw([SMALL, TODAY]);
    expect(tickets.map(pictureOf).every((src) => src.includes('/p'))).toBe(
      true,
    );
  });
});
