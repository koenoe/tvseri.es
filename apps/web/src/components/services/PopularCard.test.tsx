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
