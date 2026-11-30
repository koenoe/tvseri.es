import { describe, expect, it } from 'vitest';

import { setCacheItem } from '@/lib/db/cache';

import { db } from '../../../test/db';
import { type CatalogueStep, prepareCatalogue } from './catalogue';

/**
 * The shared store with entries the size Disney+'s are (a title and its
 * ~200-character pid): listed a page at a time, stored in parts.
 */

type Entry = Readonly<{ id: string; pid: string; title: string }>;

const NOW = Date.parse('2026-11-30T12:00:00Z');
const DAY = 86_400_000;
const FRESHNESS = { rebuildAfter: 7 * DAY, refreshAfter: 7 * DAY };

const entry = (n: number): Entry => ({
  id: `title-${n}`,
  pid: `${'p'.repeat(200)}${n}`,
  title: `A title of some length, number ${n}`,
});

/** Pages of `size` entries, `pages` of them; counts the requests */
const lister = (pages: number, size: number) => {
  const asked: number[] = [];
  const step: CatalogueStep<number, Entry> = async (page) => {
    asked.push(page);
    return {
      entries: Array.from({ length: size }, (_, n) => entry(page * size + n)),
      work: page + 1 < pages ? page + 1 : null,
    };
  };
  return { asked, step };
};

const prepareFully = async (
  step: CatalogueStep<number, Entry>,
  options: Readonly<{ budget?: number; now?: number }> = {},
) => {
  const { budget = Number.POSITIVE_INFINITY, now = NOW } = options;
  for (let run = 0; run < 100; run++) {
    let left = budget;
    const result = await prepareCatalogue({
      builder: 'profile-a',
      freshness: FRESHNESS,
      hasTime: () => left-- > 0,
      name: 'test:catalogue:GB',
      now,
      start: () => 0,
      step,
    });
    if (!result.ok || 'entries' in result) {
      return result;
    }
  }
  throw new Error('never ready');
};

describe('prepareCatalogue (shared store)', () => {
  it('keeps every entry across steps, in parts well under the item limit', async () => {
    const { asked, step } = lister(12, 1000);
    const result = await prepareFully(step, { budget: 3 });
    expect(result.ok && 'entries' in result && result.entries).toHaveLength(
      12_000,
    );
    // Each request once: the progress is stored after every one
    expect(asked).toEqual([...Array(12).keys()]);
    for (const item of db.dump('Cache')) {
      expect(JSON.stringify(item).length).toBeLessThan(150_000);
    }
  });

  it('serves the stored list for a week, then lists it again whole', async () => {
    const first = lister(2, 10);
    await prepareFully(first.step);
    const again = lister(2, 10);
    expect(
      await prepareFully(again.step, { now: NOW + 6 * DAY }),
    ).toMatchObject({ ok: true });
    expect(again.asked).toEqual([]);
    const later = await prepareFully(again.step, { now: NOW + 8 * DAY });
    expect(later.ok && 'entries' in later && later.entries).toHaveLength(20);
    expect(again.asked).toEqual([0, 1]);
  });

  // HBO Max's progress from before the store was shared kept `windows`
  it('lists anew over progress stored in an older shape', async () => {
    await setCacheItem('test:catalogue:GB:build:profile-a', {
      buffer: [],
      count: 0,
      windows: [{ gte: 0, lt: 1, type: 'EPISODE' }],
    });
    const result = await prepareFully(lister(2, 10).step);
    expect(result.ok && 'entries' in result && result.entries).toHaveLength(20);
  });

  it('refuses an empty listing as changed, never as no history', async () => {
    expect(await prepareFully(lister(3, 0).step)).toEqual({
      ok: false,
      reason: 'changed',
    });
  });

  it('keeps its progress when a request fails, and goes on from there', async () => {
    const { asked, step } = lister(4, 5);
    let calls = 0;
    const flaky: CatalogueStep<number, Entry> = async (page) =>
      ++calls === 3 ? { ok: false, reason: 'unavailable' } : step(page);
    expect(await prepareFully(flaky)).toEqual({
      ok: false,
      reason: 'unavailable',
    });
    const result = await prepareFully(step);
    expect(result.ok && 'entries' in result && result.entries).toHaveLength(20);
    expect(asked).toEqual([0, 1, 2, 3]);
  });
});
