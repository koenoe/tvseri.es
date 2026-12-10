// @vitest-environment jsdom
import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GridShow } from '@/lib/discover/landing/types';
import MarkingProvider, {
  useMarkingStoreApi,
} from '@/lib/marking/MarkingProvider';
import ShowGridList from './ShowGridList';

// the sentinel comes into view: the way a reader scrolls to the end
let enter: (() => void) | null = null;
vi.mock('motion/react', async (original) => ({
  ...(await original<typeof import('motion/react')>()),
  inView: (_element: Element, onEnter: () => void) => {
    enter = onEnter;
    return () => {
      enter = null;
    };
  },
}));

// every test is its own history entry: no list restored from the one before
let entry = 0;
vi.mock('@/lib/navigation/getHistoryKey', () => ({
  default: () => `entry-${entry}`,
}));

beforeEach(() => {
  entry += 1;
  enter = null;
});

const show = (id: number, runtime: string | null = '4h 48m'): GridShow => ({
  id,
  poster: null,
  runtime,
  slug: `show-${id}`,
  title: `Show ${id}`,
});

function Watched({ ids }: Readonly<{ ids: ReadonlyArray<number> }>) {
  const store = useMarkingStoreApi();
  store.getState().setLibrary({
    ids: { favorites: [], inProgress: [], watched: ids, watchlist: [] },
    status: 'ready',
  });
  return null;
}

const draw = (
  readPage: (cursor: string) => Promise<unknown>,
  nextCursor: string | null = '2',
) =>
  render(
    <MarkingProvider>
      <Watched ids={[1]} />
      <ShowGridList
        nextCursor={nextCursor}
        readPage={readPage}
        shows={[show(1), show(2, null)]}
      />
    </MarkingProvider>,
  );

describe('ShowGridList', () => {
  it('draws each show as a link with its title and runtime, Watched on a watched one', () => {
    draw(vi.fn());
    expect(screen.getAllByRole('link')).toHaveLength(2);
    expect(screen.getAllByText('4h 48m')).toHaveLength(1);
    expect(screen.getAllByText('Watched')).toHaveLength(1);
  });

  it('reads the next page when the end is near, and keeps reading until the last', async () => {
    const readPage = vi
      .fn()
      .mockResolvedValueOnce({ items: [show(3)], nextCursor: '3' })
      .mockResolvedValueOnce({ items: [show(4)], nextCursor: null });
    draw(readPage);
    await act(async () => enter?.());
    expect(readPage).toHaveBeenLastCalledWith('2');
    expect(screen.getAllByRole('link')).toHaveLength(3);
    await act(async () => enter?.());
    expect(readPage).toHaveBeenLastCalledWith('3');
    expect(screen.getAllByRole('link')).toHaveLength(4);
    expect(enter).toBeNull();
  });

  it('says so, with a way to retry, when a page does not load', async () => {
    const readPage = vi.fn().mockResolvedValue(null);
    draw(readPage);
    await act(async () => enter?.());
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy(),
    );
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });

  it('reads nothing on the last page', () => {
    draw(vi.fn(), null);
    expect(enter).toBeNull();
  });
});
