import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/utils/logWarn', () => ({ logWarn: () => undefined }));

import { readThroughStale } from '@/lib/db/cache/readThroughStale';

const NOW = Date.UTC(2026, 11, 16, 12);
const KEY = 'flight-test:v1:1';
const FRESH = 60;
const KEEP = 3600;

/** A load held until `release` */
const held = <T>(value: T) => {
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const load = vi.fn(async () => {
    await gate;
    return value;
  });
  return { load, release };
};

/** Settles on the next turns: which reads answered while the load is held */
const answered = async <T>(reads: ReadonlyArray<Promise<T>>) => {
  const seen: Array<T | 'waiting'> = reads.map(() => 'waiting');
  reads.forEach((read, index) => {
    void read.then((value) => {
      seen[index] = value;
    });
  });
  for (let turn = 0; turn < 20; turn++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return seen;
};

describe('readThroughStale: one refresh per key per instance', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('refreshes a stale copy once; the reads that come while it runs answer the stale copy', async () => {
    await readThroughStale(KEY, FRESH, KEEP, async () => 'old');
    vi.setSystemTime(NOW + (FRESH + 1) * 1000);
    const { load, release } = held('new');

    const reads = Array.from({ length: 5 }, () =>
      readThroughStale(KEY, FRESH, KEEP, load),
    );
    const seen = await answered(reads);

    expect(load).toHaveBeenCalledTimes(1);
    expect(seen.filter((value) => value === 'old')).toHaveLength(4);
    release();
    expect(await Promise.all(reads)).toContain('new');
    expect(await readThroughStale(KEY, FRESH, KEEP, load)).toBe('new');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('loads a missing copy once for every read that wants it', async () => {
    const { load, release } = held('first');

    const reads = Array.from({ length: 4 }, () =>
      readThroughStale(`${KEY}:missing`, FRESH, KEEP, load),
    );
    await answered(reads);
    release();

    expect(await Promise.all(reads)).toEqual([
      'first',
      'first',
      'first',
      'first',
    ]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('a read that wants a younger copy than a fresh one waits for the refresh under way', async () => {
    await readThroughStale(`${KEY}:young`, FRESH, KEEP, async () => 'old');
    vi.setSystemTime(NOW + 30 * 1000);
    const { load, release } = held('new');

    const reads = Array.from({ length: 3 }, () =>
      readThroughStale(`${KEY}:young`, FRESH, KEEP, load, {
        maxAgeSeconds: 10,
      }),
    );
    await answered(reads);
    release();

    expect(await Promise.all(reads)).toEqual(['new', 'new', 'new']);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
