// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

import type { DiaryRow as Row } from '@/lib/profile/diary';
import DiaryRow from './DiaryRow';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ prefetch: () => {} }),
}));
vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    prefetch: _prefetch,
    ...rest
  }: Readonly<{ children: ReactNode; href: string; prefetch?: unknown }>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true;
});
afterAll(() => {
  MotionGlobalConfig.skipAnimations = false;
});
afterEach(cleanup);

const episode = (season: number, number: number, title: string | null) => ({
  code: `S${String(season).padStart(2, '0')}E${String(number).padStart(2, '0')}`,
  episode: number,
  key: `${season}:${number}`,
  runtime: 52,
  season,
  title,
});

const base: Row = {
  bulk: false,
  episodes: [episode(1, 2, 'Half Loop')],
  key: '2025-12-03:1',
  poster: null,
  range: 'S01E02',
  runtime: 52,
  season: 1,
  seriesId: 95396,
  show: 'Severance',
  slug: 'severance',
  title: 'Half Loop',
};

const run: Row = {
  ...base,
  episodes: [
    episode(1, 2, 'Half Loop'),
    episode(1, 3, 'In Perpetuity'),
    episode(1, 4, 'The You You Are'),
  ],
  range: 'S01E02–E04',
  runtime: 156,
  title: null,
};

const long: Row = {
  ...run,
  episodes: [
    ...run.episodes,
    episode(1, 5, 'Hide and Seek'),
    episode(1, 6, 'Defiant Jazz'),
  ],
  range: 'S01E02–E06',
  runtime: 260,
};

describe('DiaryRow (one show on one day)', () => {
  it('one episode: code, title and runtime, the row opens the episode', () => {
    render(<DiaryRow row={base} />);
    const link = screen.getByRole('link', { name: /Severance/ });
    expect(link.getAttribute('href')).toBe(
      '/95396/severance?season=1&episode=2',
    );
    expect(screen.getByText('S01E02')).toBeTruthy();
    expect(screen.getByText('Half Loop')).toBeTruthy();
    expect(screen.getByText('52m')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('several episodes: the range, the count and every line, always open', () => {
    render(<DiaryRow row={run} />);
    expect(screen.getByText('S01E02–E04')).toBeTruthy();
    expect(screen.getByText('3 episodes')).toBeTruthy();
    expect(screen.getByText('2h 36m')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    const links = within(screen.getByRole('list')).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/95396/severance?season=1&episode=2',
      '/95396/severance?season=1&episode=3',
      '/95396/severance?season=1&episode=4',
    ]);
    expect(screen.getByText('The You You Are')).toBeTruthy();
  });

  it('a run’s ⋯ sits in the row’s slot, as a single’s does', () => {
    render(
      <DiaryRow
        action={<button type="button">More actions for Severance</button>}
        row={run}
      />,
    );
    expect(
      screen.getByRole('button', { name: 'More actions for Severance' }),
    ).toBeTruthy();
  });

  it('the ⋯ is always shown, on a phone too: never waits for hover', () => {
    render(
      <DiaryRow
        action={<button type="button">More actions for Severance</button>}
        row={base}
      />,
    );
    const cell = screen.getByRole('button', {
      name: 'More actions for Severance',
    }).parentElement;
    expect(cell?.className).not.toMatch(/opacity-0|hidden/);
  });

  it('past three, "Show all N" opens the rest in place and moves focus to it', async () => {
    const user = userEvent.setup();
    render(<DiaryRow row={long} />);
    const list = screen.getByRole('list');
    expect(within(list).getAllByRole('link')).toHaveLength(3);
    const toggle = screen.getByRole('button', { name: /Show all 5/ });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-controls')).toBe(list.id);

    await user.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const links = within(list).getAllByRole('link');
    expect(links).toHaveLength(5);
    expect(document.activeElement).toBe(links[3]);

    await user.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    await vi.waitFor(() =>
      expect(within(list).getAllByRole('link')).toHaveLength(3),
    );
  });

  it('a run that drops to three loses its pill and keeps its lines', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<DiaryRow row={long} />);
    await user.click(screen.getByRole('button', { name: /Show all 5/ }));
    rerender(
      <DiaryRow row={{ ...long, episodes: long.episodes.slice(0, 3) }} />,
    );
    expect(screen.queryByRole('button')).toBeNull();
    await vi.waitFor(() =>
      expect(
        within(screen.getByRole('list')).getAllByRole('link'),
      ).toHaveLength(3),
    );
  });

  it('a bulk mark says so', () => {
    render(<DiaryRow row={{ ...run, bulk: true }} />);
    expect(screen.getByText('Marked in one go')).toBeTruthy();
  });
});
