// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import type { AppWelcomeTile } from '@tvseri.es/schemas';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Grid } from '@/app/welcome/_lib/gridPages';
import { welcomeAnswer } from '@/lib/welcome/answer';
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
    states: new Map(),
    welcome,
  };
  const view = render(<WelcomeGrid {...props} query={query} search={search} />);
  return {
    rerender: (nextQuery: string, nextSearch: SearchState) =>
      view.rerender(
        <WelcomeGrid {...props} query={nextQuery} search={nextSearch} />,
      ),
    unmount: view.unmount,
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

  it('draws the count at the start over any set, short or full', () => {
    for (const count of [1, 3, 8]) {
      const grid = renderGrid('bre', { items: tiles(count), kind: 'results' });
      expect(screen.getByRole('status').className).not.toContain('center');
      grid.unmount();
    }
  });

  it('starts a short set of results under its count, not centred', () => {
    renderGrid('bre', { items: tiles(2), kind: 'results' });
    const posters = document.querySelector('[data-slot="welcome-grid"]');
    expect(posters?.className.split(' ')).toContain('grid');
    expect(posters?.className.split(' ')).not.toContain('justify-center');
  });

  it('sits 12px over the ghosts while searching, 16px over a count', () => {
    const grid = renderGrid('bre', { ghosts: true, kind: 'loading' });
    const stack = screen.getByRole('status').parentElement as Element;
    expect(stack.className.split(' ')).toContain('gap-3');
    grid.rerender('bre', { items: tiles(3), kind: 'results' });
    expect(stack.className.split(' ')).toContain('gap-4');
  });
});

describe('WelcomeGrid Try again', () => {
  it('reaches 44px for the pointer from the 36px pill', () => {
    renderGrid('bre', { kind: 'error' });
    const retry = screen.getByRole('button', { name: welcome.search.retry });
    expect(retry.className.split(' ')).toContain('after:-inset-y-1');
  });
});
