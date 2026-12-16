import type {
  AppWelcomeStates,
  AppWelcomeSuggestions,
  AppWelcomeTile,
} from '@tvseri.es/schemas';
import { describe, expect, it, vi } from 'vitest';

import { createKnownTiles } from './knownTiles';

const tile = (seriesId: number): AppWelcomeTile => ({
  backdropColor: null,
  poster: null,
  premiere: null,
  seasons: null,
  seriesId,
  slug: `s-${seriesId}`,
  state: null,
  subline: null,
  title: `Series ${seriesId}`,
});

const answer = (ids: ReadonlyArray<number>): AppWelcomeSuggestions => ({
  items: ids.map(tile),
  nextPage: null,
  top: null,
});

const WATCHING = { kind: 'watching', label: 'Up to S01E03' } as const;

const statesOf = (ids: ReadonlyArray<number>): AppWelcomeStates => ({
  states: ids.map((seriesId) => ({
    seriesId,
    state: seriesId === 1399 ? WATCHING : null,
  })),
});

describe('createKnownTiles', () => {
  it('knows a tile and its state together, once the states arrive', async () => {
    const readStates = vi.fn(async (ids: ReadonlyArray<number>) =>
      statesOf(ids),
    );
    const store = createKnownTiles(readStates);
    const remembering = store.getState().remember(answer([1, 1399]));
    expect(store.getState().known.size).toBe(0);
    await remembering;
    expect([...store.getState().known.keys()]).toEqual([1, 1399]);
    expect(store.getState().server.get(1399)).toEqual(WATCHING);
    expect(store.getState().server.get(1)).toBeNull();
  });

  it('asks only for series it has no state for, sixty at a time', async () => {
    const readStates = vi.fn(async (ids: ReadonlyArray<number>) =>
      statesOf(ids),
    );
    const store = createKnownTiles(readStates);
    await store.getState().remember(answer([1, 2]));
    const many = Array.from({ length: 70 }, (_, i) => i + 1);
    await store.getState().remember(answer(many));
    expect(readStates).toHaveBeenCalledTimes(3);
    expect(readStates.mock.calls[1]?.[0]).toHaveLength(60);
    expect(readStates.mock.calls[1]?.[0]?.[0]).toBe(3);
    expect(readStates.mock.calls[2]?.[0]).toHaveLength(8);
    expect(store.getState().known.size).toBe(70);
  });

  it('keeps the first words it had for a tile', async () => {
    const store = createKnownTiles(async (ids) => statesOf(ids));
    await store.getState().remember(answer([1]));
    await store
      .getState()
      .remember({ ...answer([]), items: [{ ...tile(1), title: 'Renamed' }] });
    expect(store.getState().known.get(1)?.title).toBe('Series 1');
  });

  it('a failed read leaves the tiles unpicked, and the next answer asks again', async () => {
    const readStates = vi
      .fn<(ids: ReadonlyArray<number>) => Promise<AppWelcomeStates | null>>()
      .mockResolvedValueOnce(null)
      .mockImplementation(async (ids) => statesOf(ids));
    const store = createKnownTiles(readStates);
    await store.getState().remember(answer([1399]));
    expect(store.getState().known.has(1399)).toBe(true);
    expect(store.getState().server.has(1399)).toBe(false);
    await store.getState().remember(answer([1399]));
    expect(store.getState().server.get(1399)).toEqual(WATCHING);
  });

  it('a series the read left out is unpicked', async () => {
    const store = createKnownTiles(async () => ({ states: [] }));
    await store.getState().remember(answer([1]));
    expect(store.getState().server.get(1)).toBeNull();
  });

  it('nothing new: no read, the same maps', async () => {
    const readStates = vi.fn(async (ids: ReadonlyArray<number>) =>
      statesOf(ids),
    );
    const store = createKnownTiles(readStates);
    await store.getState().remember(answer([1]));
    const { known, server } = store.getState();
    await store.getState().remember(answer([1]));
    expect(readStates).toHaveBeenCalledTimes(1);
    expect(store.getState().known).toBe(known);
    expect(store.getState().server).toBe(server);
  });
});
