// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import type { LibraryShelf } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';
import type { SeriesBase } from '@/lib/marking/types';
import type { TileView } from '@/lib/profile/tileView';
import { useShelfCounts, useShelfLanding } from '../../_lib/shelfCounts';
import useShelfTiles, { offWatchlistReason } from './useShelfTiles';

const COUNTS = {
  all: 10,
  favourites: 3,
  finished: 4,
  snoozed: 3,
  stopped: 1,
  watching: 2,
  watchlist: 5,
};

const tile = (id: number) => ({ id }) as TileView;
/** The server's first page: the same object until a new one arrives */
const FIRST = {};
const ids = (tiles: ReadonlyArray<TileView>) => tiles.map((entry) => entry.id);

type Props = Readonly<{
  first: object;
  snoozed?: Readonly<Record<number, boolean>>;
  stopped: Readonly<Record<number, boolean>>;
  items: ReadonlyArray<TileView>;
  shelf: LibraryShelf;
}>;

/** The shelf's tiles and the shelf counts the page shows, for one profile */
function setup(username: string, initial: Partial<Props> = {}) {
  const props: Props = {
    first: FIRST,
    items: [tile(1), tile(2), tile(3)],
    shelf: 'watchlist',
    stopped: {},
    ...initial,
  };
  return renderHook(
    (current: Props) => ({
      counts: useShelfCounts(username, COUNTS),
      shelf: useShelfTiles({ ...current, username }),
    }),
    { initialProps: props },
  );
}

describe('useShelfTiles: leave, come back, Undo', () => {
  it('a show that leaves is gone from the tiles and its counts move with it', () => {
    const { result } = setup('lena');
    act(() => result.current.shelf.leave([2], 'watchlist-remove'));
    expect(ids(result.current.shelf.tiles)).toEqual([1, 3]);
    expect(result.current.counts?.watchlist).toBe(4);
    expect(result.current.shelf.moving).toBe(true);
  });

  it('coming back (a failed bulk write) puts the tile and its counts back', () => {
    const { result } = setup('omar');
    act(() => result.current.shelf.leave([1, 3], 'finished'));
    expect(result.current.counts).toMatchObject({ finished: 6, watching: 0 });
    act(() => result.current.shelf.comeBack([3], 'finished'));
    expect(ids(result.current.shelf.tiles)).toEqual([2, 3]);
    expect(result.current.counts).toMatchObject({ finished: 5, watching: 1 });
  });

  it('a stop (Q, Paused) leaves Watching at once with its counts; Undo brings both back', () => {
    const { rerender, result } = setup('pia', { shelf: 'watching' });
    const watching = (stopped: Readonly<Record<number, boolean>>) =>
      rerender({
        first: FIRST,
        items: [tile(1), tile(2), tile(3)],
        shelf: 'watching',
        stopped,
      });
    // the store says it at once: the tile and the counts follow it
    watching({ 2: true });
    expect(ids(result.current.shelf.tiles)).toEqual([1, 3]);
    expect(result.current.counts).toMatchObject({ stopped: 2, watching: 1 });
    expect(result.current.shelf.moving).toBe(true);
    // the toast's Undo
    watching({ 2: false });
    expect(ids(result.current.shelf.tiles)).toEqual([1, 2, 3]);
    expect(result.current.counts).toMatchObject({ stopped: 1, watching: 2 });
  });

  it('a stop the bulk action already counted is counted once', () => {
    const { rerender, result } = setup('kit', { shelf: 'watching' });
    act(() => result.current.shelf.leave([2], 'stop'));
    rerender({
      first: FIRST,
      items: [tile(1), tile(2), tile(3)],
      shelf: 'watching',
      stopped: { 2: true },
    });
    expect(result.current.counts).toMatchObject({ stopped: 2, watching: 1 });
  });

  it('Stopped drops a show watched again (Q, a new watch), and Undo stops it again', () => {
    const { rerender, result } = setup('quin', {
      items: [tile(1), tile(2), tile(4)],
      shelf: 'stopped',
      stopped: { 4: true },
    });
    expect(ids(result.current.shelf.tiles)).toEqual([1, 2, 4]);
    const stopped = (state: Readonly<Record<number, boolean>>) =>
      rerender({
        first: FIRST,
        items: [tile(1), tile(2), tile(4)],
        shelf: 'stopped',
        stopped: state,
      });
    stopped({ 1: false, 4: true });
    expect(ids(result.current.shelf.tiles)).toEqual([2, 4]);
    expect(result.current.counts).toMatchObject({ stopped: 0, watching: 3 });
    stopped({ 1: true, 4: true });
    expect(ids(result.current.shelf.tiles)).toEqual([1, 2, 4]);
    expect(result.current.counts).toMatchObject({ stopped: 1, watching: 2 });
  });

  it('a new first page starts over: nothing has left it, and it is a new list', () => {
    const { rerender, result } = setup('rui');
    act(() => result.current.shelf.leave([1], 'watchlist-remove'));
    const list = result.current.shelf.list;
    rerender({
      first: {},
      items: [tile(1), tile(2)],
      shelf: 'watchlist',
      stopped: {},
    });
    expect(ids(result.current.shelf.tiles)).toEqual([1, 2]);
    expect(result.current.shelf.list).toBe(list + 1);
  });

  it('a new first page mid-exit ends the move: the old exits never finish', () => {
    const { rerender, result } = setup('piper');
    act(() => result.current.shelf.leave([1], 'watchlist-remove'));
    rerender({
      first: {},
      items: [tile(2)],
      shelf: 'watchlist',
      stopped: {},
    });
    expect(result.current.shelf.moving).toBe(false);
  });

  it('the move ends when the exits are done', () => {
    const { result } = setup('sol');
    act(() => result.current.shelf.leave([1], 'watchlist-remove'));
    act(() => result.current.shelf.settled());
    expect(result.current.shelf.moving).toBe(false);
  });
});

describe('a snooze (the Remote’s S) moves tiles as a stop does', () => {
  const on = (
    rerender: (props: Props) => void,
    shelf: LibraryShelf,
    snoozed: Readonly<Record<number, boolean>>,
    stopped: Readonly<Record<number, boolean>> = {},
  ) =>
    rerender({
      first: FIRST,
      items: [tile(1), tile(2), tile(3)],
      shelf,
      snoozed,
      stopped,
    });

  it('leaves Watching for Snoozed at once; Undo brings it back', () => {
    const { rerender, result } = setup('tess', { shelf: 'watching' });
    on(rerender, 'watching', { 1: false, 2: true });
    expect(ids(result.current.shelf.tiles)).toEqual([1, 3]);
    expect(result.current.counts).toMatchObject({ snoozed: 4, watching: 1 });
    on(rerender, 'watching', { 1: false, 2: false });
    expect(ids(result.current.shelf.tiles)).toEqual([1, 2, 3]);
    expect(result.current.counts).toMatchObject({ snoozed: 3, watching: 2 });
  });

  it('Back to watching leaves Snoozed for Watching; a stop leaves it for Stopped', () => {
    const { rerender, result } = setup('uma', {
      shelf: 'snoozed',
      snoozed: { 1: true, 2: true, 3: true },
    });
    expect(ids(result.current.shelf.tiles)).toEqual([1, 2, 3]);
    on(rerender, 'snoozed', { 1: false, 2: true, 3: true });
    expect(ids(result.current.shelf.tiles)).toEqual([2, 3]);
    expect(result.current.counts).toMatchObject({ snoozed: 2, watching: 3 });
    on(rerender, 'snoozed', { 1: false, 2: false, 3: true }, { 2: true });
    expect(ids(result.current.shelf.tiles)).toEqual([3]);
    expect(result.current.counts).toMatchObject({
      snoozed: 1,
      stopped: 2,
      watching: 3,
    });
  });

  it('a series the store knows nothing about stays where the server put it', () => {
    const { result } = setup('vic', { shelf: 'snoozed' });
    expect(ids(result.current.shelf.tiles)).toEqual([1, 2, 3]);
  });
});

describe('a show started from the Watchlist shelf', () => {
  const library = {
    favorites: [],
    inProgress: [2],
    watched: [3],
    watchlist: [1],
  };

  it('says why it left: started, finished in one go, or taken off', () => {
    expect(offWatchlistReason(library, 1)).toBeNull();
    expect(offWatchlistReason(library, 2)).toBe('started');
    expect(offWatchlistReason(library, 3)).toBe('started-finished');
    expect(offWatchlistReason(library, 4)).toBe('watchlist-remove');
  });

  it('counts a mark not saved yet: the Remote can close before it is', () => {
    const view = (watched: Record<string, true>): SeriesBase => ({
      over: false,
      prefs: null,
      seasons: [{ airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 1 }],
      seriesId: 1,
      skipped: [],
      status: { isFavorited: false, isWatchlisted: true },
      watched: Object.fromEntries(
        Object.keys(watched).map((code) => [
          code,
          { runtime: 0, watchedAt: 1 },
        ]),
      ),
    });
    expect(offWatchlistReason(library, 1, view({}))).toBeNull();
    expect(offWatchlistReason(library, 1, view({ S01E01: true }))).toBe(
      'started',
    );
    expect(
      offWatchlistReason(library, 1, view({ S01E01: true, S01E02: true })),
    ).toBe('started-finished');
  });

  it('moves its count to Watching, or to Finished', () => {
    const { result } = setup('piper');
    act(() => result.current.shelf.leave([2], 'started'));
    expect(result.current.counts).toMatchObject({ watching: 3, watchlist: 4 });
    act(() => result.current.shelf.leave([3], 'started-finished'));
    expect(result.current.counts).toMatchObject({ finished: 5, watchlist: 3 });
    expect(ids(result.current.shelf.tiles)).toEqual([1]);
  });
});

describe('a show watched again in this tab still leaves when finished', () => {
  it('on Watching, a finished tile goes even though its stop ended here', () => {
    const { result } = setup('noor', {
      shelf: 'watching',
      stopped: { 2: false },
    });
    act(() => result.current.shelf.leave([2], 'finished'));
    expect(ids(result.current.shelf.tiles)).toEqual([1, 3]);
  });
});

describe('a show finished here lands on Finished', () => {
  function landing(username: string) {
    const props: Props = {
      first: FIRST,
      items: [tile(1), tile(2), tile(3)],
      shelf: 'watching',
      stopped: {},
    };
    return renderHook(() => ({
      landed: useShelfLanding(username, 'finished'),
      shelf: useShelfTiles({ ...props, username }),
    }));
  }

  it('lands when a mark made here finished it', () => {
    const { result } = landing('tam');
    act(() => result.current.shelf.leave([2], 'finished', { marked: true }));
    expect(result.current.landed).not.toBe(0);
  });

  it('a show that was already finished, or any other leave, never lands', () => {
    const { result } = landing('uma');
    act(() => {
      result.current.shelf.leave([1], 'finished');
      result.current.shelf.leave([2], 'stop', { marked: true });
    });
    act(() => result.current.shelf.comeBack([1], 'finished'));
    expect(result.current.landed).toBe(0);
  });
});
