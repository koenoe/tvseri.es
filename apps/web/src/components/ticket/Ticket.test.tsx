// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import type { ComingUpItem } from '@tvseri.es/schemas';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import Ticket from './Ticket';
import { ticketText } from './ticketText';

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

const NOW = Date.UTC(2026, 11, 2);

const item = (over: Partial<ComingUpItem>): ComingUpItem => ({
  date: '2026-12-18',
  daysToGo: 16,
  episode: 10,
  kind: 'season-finale',
  onWatchlist: true,
  posterImage: '',
  provider: null,
  release: 'weekly',
  season: 4,
  seriesId: 153312,
  slug: 'tulsa-king',
  title: 'Tulsa King',
  ...over,
});

const ALL_OUT = { count: 10, date: '2026-12-18' };

const draw = (ticket: ComingUpItem) =>
  render(<Ticket item={ticket} now={NOW} text={ticketText(ticket)} />);

describe('Ticket', () => {
  it('a waiting ticket is tagged Waiting, in place of Watchlist', () => {
    draw(item({ allOut: ALL_OUT, waiting: {} }));
    expect(screen.getByText('All 10 out')).toBeTruthy();
    expect(screen.getByText('Waiting')).toBeTruthy();
    expect(screen.getByText('for the full season')).toBeTruthy();
    expect(screen.queryByText('Watchlist')).toBeNull();
  });

  it('without its season’s episodes: Season finale, still tagged Waiting', () => {
    draw(item({ waiting: {} }));
    expect(screen.getByText('Season finale')).toBeTruthy();
    expect(screen.getByText('Waiting')).toBeTruthy();
  });

  it('every member’s finale of a weekly season says all of it is out', () => {
    draw(item({ allOut: ALL_OUT }));
    expect(screen.getByText('All 10 out')).toBeTruthy();
    expect(screen.getByText('Season finale')).toBeTruthy();
    expect(screen.getByText('Watchlist')).toBeTruthy();
  });

  it('any other ticket is as it was: the watchlist tag, the finale label', () => {
    draw(item({}));
    expect(screen.getByText('Watchlist')).toBeTruthy();
    expect(screen.getByText('Season finale')).toBeTruthy();
    expect(screen.queryByText('Waiting')).toBeNull();
  });
});
