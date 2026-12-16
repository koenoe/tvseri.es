// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import type { AppWelcomeTile } from '@tvseri.es/schemas';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { welcomeAnswer } from '@/lib/welcome/answer';

import type { Grid } from '../../_lib/useSuggestions';
import type { SearchState } from '../../_lib/useWelcomeSearch';

vi.mock('next/image', () => ({
  default: ({ alt }: { alt: string }) => (
    // biome-ignore lint/performance/noImgElement: test double for next/image
    <img alt={alt} />
  ),
}));
vi.mock('@/lib/marking/useIntentSeed', () => ({
  default: () => ({ intent: () => undefined }),
}));
vi.mock('../../_lib/TilesContext', () => ({
  usePreloadCard: () => () => Promise.resolve(null),
}));
vi.mock('../../_lib/useViewportFit', () => ({ useViewportFit: () => 6 }));

import WelcomeGrid from './WelcomeGrid';

const welcome = welcomeAnswer({
  generate: () => 'calm-otter-1',
  hasServices: false,
  region: 'GB',
  setup: null,
  top: null,
  username: 'calm-otter-1',
});

const tile = (seriesId: number): AppWelcomeTile => ({
  backdropColor: null,
  poster: null,
  premiere: null,
  seasons: 2,
  seriesId,
  slug: `series-${seriesId}`,
  state: null,
  subline: null,
  title: `Series ${seriesId}`,
});

const tiles = (count: number) =>
  Array.from({ length: count }, (_, index) => tile(index + 1));

const READY: Grid = { items: tiles(12), nextPage: null, status: 'ready' };

afterEach(cleanup);

function renderGrid(query: string, search: SearchState, grid: Grid = READY) {
  const props = {
    grid,
    list: 'watching' as const,
    mode: 'watching' as const,
    onMore: vi.fn(),
    onOpen: vi.fn(),
    onRetryGrid: vi.fn(),
    onRetrySearch: vi.fn(),
    onTap: vi.fn(),
    seenHere: new Set<number>(),
    states: new Map(),
    welcome,
  };
  const view = render(<WelcomeGrid {...props} query={query} search={search} />);
  return {
    rerender: (nextQuery: string, nextSearch: SearchState) =>
      view.rerender(
        <WelcomeGrid {...props} query={nextQuery} search={nextSearch} />,
      ),
  };
}

describe('WelcomeGrid status line', () => {
  it('is one region that stays mounted while only its words change', () => {
    const grid = renderGrid('', { kind: 'idle' });
    const status = screen.getByRole('status');
    expect(status.textContent).toBe('');

    grid.rerender('bre', { ghosts: false, kind: 'loading' });
    expect(screen.getByRole('status')).toBe(status);
    expect(status.textContent).toBe('Searching…');
    // read only until the ghosts show
    expect(status.className).toBe('sr-only');

    grid.rerender('bre', { ghosts: true, kind: 'loading' });
    expect(screen.getByRole('status')).toBe(status);
    expect(status.className).not.toContain('sr-only');

    grid.rerender('bre', { items: tiles(3), kind: 'results' });
    expect(screen.getByRole('status')).toBe(status);
    expect(status.textContent).toBe('3 results');

    grid.rerender('bre', { items: [], kind: 'results' });
    expect(screen.getByRole('status')).toBe(status);
    expect(status.textContent).toBe('No series called “bre”');

    grid.rerender('bre', { kind: 'error' });
    expect(screen.getByRole('status')).toBe(status);
    expect(status.textContent).toBe(welcome.search.error);
    expect(screen.getAllByRole('status')).toHaveLength(1);
  });

  it('carries no other live region', () => {
    renderGrid('bre', { ghosts: true, kind: 'loading' });
    expect(document.querySelectorAll('[aria-live]')).toHaveLength(0);
  });

  it('says 1 result, centred over a one-tile set', () => {
    renderGrid('bre', { items: tiles(1), kind: 'results' });
    const status = screen.getByRole('status');
    expect(status.textContent).toBe('1 result');
    expect(status.className.split(' ')).toContain('text-center');
  });

  it('centres the count from md for three results, where the set is centred', () => {
    renderGrid('bre', { items: tiles(3), kind: 'results' });
    const classes = screen.getByRole('status').className.split(' ');
    expect(classes).toContain('md:text-center');
    expect(classes).not.toContain('text-center');
  });

  it('keeps a full row’s count at the start', () => {
    renderGrid('bre', { items: tiles(8), kind: 'results' });
    expect(screen.getByRole('status').className).not.toContain('text-center');
  });
});

describe('WelcomeGrid Try again', () => {
  it('reaches 44px for the pointer from the 36px pill', () => {
    renderGrid('bre', { kind: 'error' });
    const retry = screen.getByRole('button', { name: welcome.search.retry });
    expect(retry.className.split(' ')).toContain('after:-inset-y-1');
  });
});
