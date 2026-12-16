// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { restOf } from '@/lib/watchProviders/popular';

import PopularCard from './PopularCard';

// Ids past TMDB's connectable ones: plain services
const PROVIDERS = Array.from({ length: 12 }, (_, i) => ({
  id: i + 1001,
  logo: `https://image.tmdb.org/t/p/w92/${i + 1}.jpg`,
  logoPath: `/${i + 1}.jpg`,
  name: `Service ${i + 1}`,
}));

const noop = () => undefined;

function pickCard(
  props: Readonly<{ placeholder?: React.ReactNode; picked?: number[] }> = {},
) {
  const onToggle = vi.fn();
  const picked = new Set(props.picked ?? []);
  render(
    <PopularCard
      label="Popular in the United Kingdom"
      onQuery={noop}
      onToggle={onToggle}
      onToggleAll={noop}
      pick={{ count: '1 picked', picked, slotClass: () => '' }}
      placeholder={props.placeholder}
      query=""
      rest={restOf({
        providers: PROVIDERS,
        query: '',
        resting: 6,
        selected: [],
        showAll: false,
      })}
      showAll={false}
    >
      <p>Services in United Kingdom</p>
    </PopularCard>,
  );
  return { onToggle };
}

describe('PopularCard picking in place (the welcome)', () => {
  it('toggles a tile where it is, its state on the tile', async () => {
    const { onToggle } = pickCard({ picked: [1002] });
    expect(
      screen
        .getByRole('button', { name: 'Service 2' })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    expect(
      screen
        .getByRole('button', { name: 'Service 1' })
        .getAttribute('aria-pressed'),
    ).toBe('false');

    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Service 1' }));

    expect(onToggle).toHaveBeenCalledWith(PROVIDERS[0]);
    expect(screen.getByText('1 picked')).toBeTruthy();
    expect(
      screen.getByRole('region', { name: 'Popular in the United Kingdom' }),
    ).toBeTruthy();
  });

  it('folds past its resting rows behind Show all', () => {
    pickCard();
    expect(screen.getByRole('button', { name: 'Show all 12' })).toBeTruthy();
  });

  it('shows the placeholder instead of the grid and its Show all', () => {
    pickCard({ placeholder: <p>Loading</p> });
    expect(screen.getByText('Loading')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Service 1' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Show all/ })).toBeNull();
  });
});

/** A region list with Netflix and its plan with ads: two picks, two tiles */
const NETFLIX_AND_ADS = [
  {
    id: 8,
    logo: 'https://image.tmdb.org/t/p/w92/netflix.jpg',
    logoPath: '/netflix.jpg',
    name: 'Netflix',
  },
  {
    id: 1796,
    logo: 'https://image.tmdb.org/t/p/w92/netflix-ads.jpg',
    logoPath: '/netflix-ads.jpg',
    name: 'Netflix Standard with Ads',
  },
];

describe.each([
  [
    'the welcome',
    { count: 'None picked', picked: new Set<number>(), slotClass: () => '' },
  ],
  ['Settings', undefined],
])('PopularCard with Netflix and Netflix with Ads (%s)', (_, pick) => {
  it('names each tile apart, on screen and to assistive tech', () => {
    render(
      <PopularCard
        label="Popular in the United Kingdom"
        onQuery={noop}
        onToggle={noop}
        onToggleAll={noop}
        pick={pick}
        query=""
        rest={restOf({
          providers: NETFLIX_AND_ADS,
          query: '',
          selected: [],
          showAll: false,
        })}
        showAll={false}
      />,
    );
    const names = screen
      .getAllByRole('button', { name: /Netflix/ })
      .map((button) => button.getAttribute('aria-label'));
    expect(names).toHaveLength(2);
    expect(new Set(names).size).toBe(2);
    expect(screen.getByText('Netflix')).toBeTruthy();
    expect(screen.getByText('Netflix Standard with Ads')).toBeTruthy();
  });
});
