import { CIRCLE_SNAPSHOT_TTL } from '@tvseri.es/constants';
import { describe, expect, it, vi } from 'vitest';

import { CIRCLE_HINT_KEY, CIRCLE_HINT_VERSION } from '@/lib/viewer/htmlHints';

import {
  correctCircleHint,
  forgetCircleHint,
  readCircleHint,
  refreshCircleHint,
  syncCircleHint,
} from './circleHint';

const NOW = Date.parse('2026-12-01T12:00:00Z');
const TTL_MS = CIRCLE_SNAPSHOT_TTL * 1000;

/** An in-memory `localStorage` */
const memoryStorage = (entries: Record<string, string> = {}) => {
  const map = new Map(Object.entries(entries));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
};

const stored = (hint: unknown) =>
  memoryStorage({ [CIRCLE_HINT_KEY]: JSON.stringify(hint) });

const hint = (extra: Record<string, unknown> = {}) => ({
  ids: [1, 2],
  t: NOW,
  u: 'koen',
  v: CIRCLE_HINT_VERSION,
  ...extra,
});

/** Storage that throws on every access (private mode, blocked storage) */
const blocked = {
  getItem: () => {
    throw new Error('blocked');
  },
  removeItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
};

describe('readCircleHint', () => {
  it('is this viewer’s stored ids and when they were fetched', () => {
    expect(readCircleHint(stored(hint()), 'koen')).toEqual({
      ids: [1, 2],
      t: NOW,
    });
  });

  it('is null for another viewer, another version, a broken entry or none', () => {
    expect(readCircleHint(stored(hint()), 'mara')).toBeNull();
    expect(readCircleHint(stored(hint({ v: 0 })), 'koen')).toBeNull();
    expect(readCircleHint(stored(hint({ ids: 'x' })), 'koen')).toBeNull();
    expect(
      readCircleHint(memoryStorage({ [CIRCLE_HINT_KEY]: '{' }), 'koen'),
    ).toBeNull();
    expect(readCircleHint(memoryStorage(), 'koen')).toBeNull();
    expect(readCircleHint(blocked, 'koen')).toBeNull();
  });
});

describe('refreshCircleHint', () => {
  it('keeps a hint younger than the snapshot and fetches nothing', async () => {
    const storage = stored(hint({ t: NOW - TTL_MS + 1000 }));
    const fetchIds = vi.fn();
    await refreshCircleHint({ fetchIds, now: NOW, storage, username: 'koen' });
    expect(fetchIds).not.toHaveBeenCalled();
  });

  it('fetches the ids again once the hint is as old as the snapshot, or there is none', async () => {
    for (const storage of [
      stored(hint({ t: NOW - TTL_MS })),
      stored(hint({ u: 'mara' })),
      memoryStorage(),
    ]) {
      const fetchIds = vi.fn().mockResolvedValue([5, 6]);
      await refreshCircleHint({
        fetchIds,
        now: NOW,
        storage,
        username: 'koen',
      });
      expect(fetchIds).toHaveBeenCalledOnce();
      expect(readCircleHint(storage, 'koen')).toEqual({ ids: [5, 6], t: NOW });
    }
  });

  it('a failed fetch leaves the old hint as it was', async () => {
    const storage = stored(hint({ t: NOW - TTL_MS }));
    const fetchIds = vi.fn().mockRejectedValue(new Error('offline'));
    await refreshCircleHint({ fetchIds, now: NOW, storage, username: 'koen' });
    expect(readCircleHint(storage, 'koen')).toEqual({
      ids: [1, 2],
      t: NOW - TTL_MS,
    });
  });

  it('blocked storage: no hint, no error', async () => {
    const fetchIds = vi.fn().mockResolvedValue([5]);
    await expect(
      refreshCircleHint({
        fetchIds,
        now: NOW,
        storage: blocked,
        username: 'koen',
      }),
    ).resolves.toBeUndefined();
  });
});

describe('correctCircleHint', () => {
  it('adds a show the hint missed and drops one it had wrong, keeping its age', () => {
    const storage = stored(hint({ t: NOW - 5000 }));
    correctCircleHint(storage, 'koen', 9, true);
    expect(readCircleHint(storage, 'koen')).toEqual({
      ids: [1, 2, 9],
      t: NOW - 5000,
    });
    correctCircleHint(storage, 'koen', 1, false);
    expect(readCircleHint(storage, 'koen')?.ids).toEqual([2, 9]);
  });

  it('writes nothing when the hint was right, or when there is none for this viewer', () => {
    const storage = stored(hint());
    const setItem = vi.spyOn(storage, 'setItem');
    correctCircleHint(storage, 'koen', 1, true);
    correctCircleHint(storage, 'koen', 9, false);
    correctCircleHint(storage, 'mara', 9, true);
    expect(setItem).not.toHaveBeenCalled();
    expect(() => correctCircleHint(blocked, 'koen', 9, true)).not.toThrow();
  });
});

describe('forgetCircleHint', () => {
  it('removes the hint, so the next show page fetches the new circle', () => {
    const storage = stored(hint());
    forgetCircleHint(storage);
    expect(readCircleHint(storage, 'koen')).toBeNull();
    expect(() => forgetCircleHint(blocked)).not.toThrow();
  });
});

describe('syncCircleHint (after the show page’s own read)', () => {
  it('fetches a stale hint first, then puts this show right in it', async () => {
    const storage = stored(hint({ t: NOW - TTL_MS }));
    const fetchIds = vi.fn().mockResolvedValue([5]);
    await syncCircleHint({
      fetchIds,
      has: true,
      now: NOW,
      seriesId: 7,
      storage,
      username: 'koen',
    });
    expect(readCircleHint(storage, 'koen')).toEqual({ ids: [5, 7], t: NOW });
  });

  it('a fresh hint is only corrected', async () => {
    const storage = stored(hint());
    const fetchIds = vi.fn();
    await syncCircleHint({
      fetchIds,
      has: false,
      now: NOW,
      seriesId: 1,
      storage,
      username: 'koen',
    });
    expect(fetchIds).not.toHaveBeenCalled();
    expect(readCircleHint(storage, 'koen')?.ids).toEqual([2]);
  });

  it('an unavailable read (no snapshot yet, a failure): fetches even a fresh hint, corrects nothing', async () => {
    const storage = stored(hint());
    const fetchIds = vi.fn().mockResolvedValue([5]);
    await syncCircleHint({
      fetchIds,
      has: null,
      now: NOW,
      seriesId: 1,
      storage,
      username: 'koen',
    });
    expect(fetchIds).toHaveBeenCalledOnce();
    expect(readCircleHint(storage, 'koen')).toEqual({ ids: [5], t: NOW });
  });
});
