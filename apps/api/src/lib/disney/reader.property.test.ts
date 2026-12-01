import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { PageCursor } from '@/lib/connections/reader';

import { db } from '../../../test/db';
import { ACCESS_TOKEN, fakeDisney } from '../../../test/fakeDisney';
import { disneyReader } from './reader';
import { toSecret } from './secret';

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));
vi.mock('@/lib/connections/pace', () => ({
  createPacer: () => async () => {},
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Reads every page of one run, stepping on past the catalogue's listing */
const readKeys = async () => {
  const keys: string[] = [];
  let page = 0;
  let from: PageCursor | null | undefined;
  for (let step = 0; step < 20; step++) {
    const opened = await disneyReader.open(
      toSecret({
        accessToken: ACCESS_TOKEN,
        country: 'GB',
        expiresAt: Date.now() + 3_600_000,
        kids: false,
      }),
      'profile-koen',
    );
    if (!opened.ok) {
      throw new Error(opened.reason);
    }
    for (;;) {
      const read = await opened.session.readPage(page, {
        from,
        hasTime: () => true,
      });
      if (!read.ok) {
        throw new Error(read.reason);
      }
      if ('walking' in read) {
        from = read.walking;
        break;
      }
      keys.push(...read.page.entries.map(({ key }) => key));
      if (!read.page.more) {
        return keys;
      }
      from = read.next;
      page += 1;
    }
  }
  throw new Error('never read to the end');
};

describe('disneyReader’s batches (property)', () => {
  it('finds a dated title wherever it sits, asking 1,000 at a time', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.integer({ max: 900, min: 1 }), {
          maxLength: 4,
          minLength: 1,
        }),
        fc.nat(),
        async (seasons, pick) => {
          db.reset();
          const disney = fakeDisney();
          vi.stubGlobal('fetch', disney.fetch);
          disney.seedNavigation();
          const series = disney.addSeries('series-p', 'Property', seasons);
          const episodes = series.seasons.flatMap(({ episodes }) => episodes);
          const dated = episodes[pick % episodes.length];
          disney.play(dated?.pid ?? '', {
            percent: 100,
            playhead: 0,
            secondsRemaining: 0,
            timestamp: '2024-01-01T20:00:00Z',
          });
          expect(await readKeys()).toEqual([dated?.id]);
          const calls = disney.callsTo('/userState');
          expect(calls).toHaveLength(Math.ceil(episodes.length / 1000));
          for (const { body } of calls) {
            expect(
              (body as { pids: string[] }).pids.length,
            ).toBeLessThanOrEqual(1000);
          }
        },
      ),
      { numRuns: 25, seed: 20261130 },
    );
  });
});
