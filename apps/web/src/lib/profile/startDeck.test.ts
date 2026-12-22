import type { Circle, ListItemWithFacts, TvSeries } from '@tvseri.es/schemas';
import { describe, expect, it, vi } from 'vitest';

import {
  borrowedDeck,
  finishedPickIds,
  isOwnDeck,
  popularDeck,
  savedSeries,
  savedWithPoster,
} from './startDeck';

const range = (length: number) =>
  Array.from({ length }, (_, index) => index + 1);
const saved = (length: number) =>
  range(length).map((id) => ({
    id,
    posterImage: `/p${id}.jpg`,
  })) as unknown as ReadonlyArray<ListItemWithFacts>;

describe('Pick one’s deck', () => {
  it('is the watchlist from three saved series with a poster', () => {
    const [first, second, third] = saved(3);
    const bare = { ...third, posterImage: '' };
    const items = [first, second, bare] as ReadonlyArray<ListItemWithFacts>;
    expect(isOwnDeck(savedWithPoster(items))).toBe(false);
    expect(isOwnDeck(savedWithPoster(saved(3)))).toBe(true);
  });

  it('reads the first eight saved series only', async () => {
    const load = vi.fn(async (id: number) => ({ id }) as TvSeries);
    const read = await savedSeries(saved(10), load);
    expect(load).toHaveBeenCalledTimes(8);
    expect(read.map((show) => show?.id ?? null)).toEqual([
      ...range(8),
      null,
      null,
    ]);
  });

  it('borrows from the circle what was finished, never a favourite', () => {
    const picks = (['finished', 'favourite', 'finished'] as const).map(
      (kind, index) => ({ kind, show: { id: index + 1 } }),
    );
    expect(finishedPickIds({ picks } as unknown as Circle)).toEqual([1, 3]);
    expect(finishedPickIds(null)).toEqual([]);
  });

  it('deals at most eight, none that Up next or the library has', () => {
    const shows = range(14).map((id) => ({
      id,
      posterImage: id === 1 ? '' : `/p${id}.jpg`,
    })) as unknown as ReadonlyArray<TvSeries>;
    const popular = popularDeck(shows);
    expect(popular.map((show) => show.id)).toEqual(range(13).slice(1));
    const library = {
      favorites: [],
      inProgress: [4],
      watched: [],
      watchlist: [],
    } as never;
    const dealt = borrowedDeck(popular, new Set([2, 3]), library);
    expect(dealt.map((show) => show.id)).toEqual([5, 6, 7, 8, 9, 10, 11, 12]);
  });
});
