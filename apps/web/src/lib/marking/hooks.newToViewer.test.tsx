// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setCookie } from '@/test/setCookie';
import { useNewToViewer } from './hooks';
import MarkingProvider, { useMarkingStore } from './MarkingProvider';
import type { MarkingStore } from './store';

const SHOWS = [1, 2, 3, 4].map((id) => ({ id }));

function Ids() {
  const shows = useNewToViewer(SHOWS);
  return (
    <span data-testid="ids">{shows.map((show) => show.id).join(',')}</span>
  );
}

const libraryStatus = (state: MarkingStore) => state.library.status;

function Status() {
  return <span data-testid="status">{useMarkingStore(libraryStatus)}</span>;
}

afterEach(() => {
  setCookie('__tvseries_user=; Max-Age=0; Path=/');
  vi.unstubAllGlobals();
});

describe('useNewToViewer: "start something new" offers nothing you have', () => {
  it('all until the library is known, then only the series in none of its lists', async () => {
    setCookie('__tvseries_user=nina; Path=/');
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              favorites: [],
              inProgress: [2],
              watched: [3],
              watchlist: [],
            }),
          ),
        ),
      ),
    );
    render(
      <MarkingProvider>
        <Ids />
      </MarkingProvider>,
    );
    await waitFor(() =>
      expect(screen.getByTestId('ids').textContent).toBe('1,4'),
    );
  });

  it('an answer that is not the library (a newer or broken route): everything, as a failed read', async () => {
    setCookie('__tvseries_user=nina; Path=/');
    const fetch = vi.fn(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            favorites: [],
            inProgress: [2],
            watched: [3],
            watchlist: 'none',
          }),
        ),
      ),
    );
    vi.stubGlobal('fetch', fetch);
    render(
      <MarkingProvider>
        <Ids />
        <Status />
      </MarkingProvider>,
    );
    await waitFor(() =>
      expect(screen.getByTestId('status').textContent).toBe('error'),
    );
    expect(screen.getByTestId('ids').textContent).toBe('1,2,3,4');
  });

  it('signed out: everything', () => {
    render(
      <MarkingProvider>
        <Ids />
      </MarkingProvider>,
    );
    expect(screen.getByTestId('ids').textContent).toBe('1,2,3,4');
  });
});
