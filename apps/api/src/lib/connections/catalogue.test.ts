import { PutItemCommand } from '@aws-sdk/client-dynamodb';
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
  options: Readonly<{
    budget?: number;
    builder?: string;
    freshness?: typeof FRESHNESS;
    now?: number;
    restricted?: boolean;
  }> = {},
) => {
  const {
    budget = Number.POSITIVE_INFINITY,
    builder = 'profile-a',
    freshness = FRESHNESS,
    now = NOW,
    restricted = false,
  } = options;
  for (let run = 0; run < 100; run++) {
    let left = budget;
    const result = await prepareCatalogue({
      builder,
      freshness,
      hasTime: () => left-- > 0,
      keyOf: ({ id }) => id,
      name: 'test:catalogue:GB',
      now,
      restricted,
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
    // Each request once: the progress is stored whenever a step stops
    expect(asked).toEqual([...Array(12).keys()]);
    for (const item of db.dump('Cache')) {
      expect(JSON.stringify(item).length).toBeLessThan(150_000);
    }
  });

  // DynamoDB's 400 KB limit is on the item's UTF-8 bytes, not its characters
  it('sizes parts by bytes, for titles outside ASCII', async () => {
    const wide: CatalogueStep<number, Entry> = async (page) => ({
      entries: Array.from({ length: 1000 }, (_, n) => ({
        id: `title-${page * 1000 + n}`,
        pid: `p${page * 1000 + n}`,
        title: `千と千尋の神隠し、${'ジ'.repeat(200)}`,
      })),
      work: page + 1 < 4 ? page + 1 : null,
    });
    await prepareFully(wide, { budget: 2 });
    for (const item of db.dump('Cache')) {
      expect(Buffer.byteLength(JSON.stringify(item))).toBeLessThan(150_000);
    }
  });

  // Disney+'s progress carries every page and series it queued
  it('keeps the progress item under the limit when the listing’s own work is large', async () => {
    const pad = 'x'.repeat(250_000);
    const heavy: CatalogueStep<
      Readonly<{ n: number; pad: string }>,
      Entry
    > = async ({ n }) => ({
      entries: Array.from({ length: 300 }, (_, at) => entry(n * 300 + at)),
      work: n + 1 < 6 ? { n: n + 1, pad } : null,
    });
    for (let run = 0; run < 20; run++) {
      let left = 2;
      const result = await prepareCatalogue({
        builder: 'profile-a',
        freshness: FRESHNESS,
        hasTime: () => left-- > 0,
        keyOf: ({ id }) => id,
        name: 'test:catalogue:GB',
        now: NOW,
        restricted: false,
        start: () => ({ n: 0, pad }),
        step: heavy,
      });
      for (const item of db.dump('Cache')) {
        expect(Buffer.byteLength(JSON.stringify(item))).toBeLessThan(300_000);
      }
      if (!result.ok || 'entries' in result) {
        expect(result.ok && 'entries' in result && result.entries).toHaveLength(
          1800,
        );
        return;
      }
    }
    throw new Error('never ready');
  });

  // The progress carries up to a part's worth of entries and the listing's
  // work: stored after every request, a listing of hundreds of requests
  // rewrote it hundreds of times (the likely cause of 1 Dec's 08:00 spike)
  it('stores its progress once a step, not once a request', async () => {
    const progressWrites = () =>
      db.calls.filter(
        (command) =>
          command instanceof PutItemCommand &&
          command.input.Item?.pk?.S ===
            'CACHE#test:catalogue:GB:build:profile-a',
      ).length;
    const { asked, step } = lister(10, 10);
    let left = 8;
    const first = await prepareCatalogue({
      builder: 'profile-a',
      freshness: FRESHNESS,
      hasTime: () => left-- > 0,
      keyOf: ({ id }) => id,
      name: 'test:catalogue:GB',
      now: NOW,
      restricted: false,
      start: () => 0,
      step,
    });
    expect(first).toEqual({ ok: true, pending: true });
    expect(asked).toHaveLength(8);
    expect(progressWrites()).toBe(1);
    // The next step goes on from the stored progress, nothing listed twice
    const result = await prepareFully(step);
    expect(result.ok && 'entries' in result && result.entries).toHaveLength(
      100,
    );
    expect(asked).toEqual([...Array(10).keys()]);
  });

  // A progress too large to store would list the same requests every step
  it('fails the step when its progress is too large to store', async () => {
    const pad = 'x'.repeat(390_000);
    const huge: CatalogueStep<
      Readonly<{ n: number; pad: string }>,
      Entry
    > = async ({ n }) => ({
      entries: [entry(n)],
      work: n + 1 < 5 ? { n: n + 1, pad } : null,
    });
    let left = 2;
    await expect(
      prepareCatalogue({
        builder: 'profile-a',
        freshness: FRESHNESS,
        hasTime: () => left-- > 0,
        keyOf: ({ id }) => id,
        name: 'test:catalogue:GB',
        now: NOW,
        restricted: false,
        start: () => ({ n: 0, pad: '' }),
        step: huge,
      }),
    ).rejects.toThrow(/progress/);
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

  // A nightly sync asks only about titles new since the member's last one,
  // so a rebuild must not make every title new again
  it('dates each title by when it was first listed, kept across a rebuild', async () => {
    await prepareFully(lister(1, 3).step);
    const rebuilt = await prepareFully(lister(1, 4).step, {
      now: NOW + 8 * DAY,
    });
    const seen =
      rebuilt.ok && 'entries' in rebuilt
        ? Object.fromEntries(
            rebuilt.entries.map(({ entry, seen }) => [entry.id, seen]),
          )
        : null;
    expect(seen).toEqual({
      'title-0': 0,
      'title-1': 0,
      'title-2': 0,
      'title-3': NOW + 8 * DAY,
    });
  });

  // A first listing finds the market as it is, nothing in it new
  it('dates a first listing’s titles long ago, and a refresh’s when it lists them', async () => {
    const freshness = { rebuildAfter: 30 * DAY, refreshAfter: DAY };
    await prepareFully(lister(1, 2).step, { freshness });
    const refreshed = await prepareFully(
      async () => ({ entries: [entry(9)], work: null }),
      { freshness, now: NOW + 2 * DAY },
    );
    expect(
      refreshed.ok &&
        'entries' in refreshed &&
        refreshed.entries.map(({ seen }) => seen),
    ).toEqual([0, 0, NOW + 2 * DAY]);
  });

  // Disney+'s parts stored before titles were dated: none of them is new
  it('reads titles stored before they were dated as listed long ago', async () => {
    await setCacheItem('test:catalogue:GB:part:old:0', [entry(0), entry(1)]);
    await setCacheItem('test:catalogue:GB', {
      builtAt: NOW,
      count: 2,
      listedThrough: NOW,
      parts: ['test:catalogue:GB:part:old:0'],
    });
    const read = await prepareFully(lister(1, 2).step);
    expect(
      read.ok && 'entries' in read && read.entries.map(({ seen }) => seen),
    ).toEqual([0, 0]);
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

  // A kids profile lists fewer titles: stored for the market, it would
  // shrink every member's history
  describe('for a kids profile', () => {
    const KIDS = { builder: 'profile-kids', restricted: true };

    it('builds its own list, never the market’s', async () => {
      const small = await prepareFully(lister(2, 5).step, KIDS);
      expect(small.ok && 'entries' in small && small.entries).toHaveLength(10);
      const member = lister(2, 10);
      const full = await prepareFully(member.step);
      expect(full.ok && 'entries' in full && full.entries).toHaveLength(20);
      expect(member.asked).toEqual([0, 1]);
    });

    it('reads the market’s list when there is one, even one due a refresh', async () => {
      const freshness = { rebuildAfter: 7 * DAY, refreshAfter: DAY };
      await prepareFully(lister(2, 10).step, { freshness });
      const kids = lister(2, 5);
      const read = await prepareFully(kids.step, {
        ...KIDS,
        freshness,
        now: NOW + 2 * DAY,
      });
      expect(read.ok && 'entries' in read && read.entries).toHaveLength(20);
      expect(kids.asked).toEqual([]);
    });
  });
});
