import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { PageCursor } from '@/lib/connections/reader';

import { db } from '../../../test/db';
import {
  ACCESS_TOKEN,
  fakeDisney,
  filmTile,
  pidOf,
} from '../../../test/fakeDisney';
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
      'profile-alex',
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

/**
 * Past bug 34a68958b: one play per title name, so of two films called The
 * Jungle Book only the first watched one was kept.
 */
describe('disneyReader’s titles that share a name (property)', () => {
  it('import-43: keeps every dated catalogue title once, newest first, whatever names they share', async () => {
    const AT = Date.parse('2025-03-08T18:00:00Z');
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record({
            name: fc.constantFrom('The Glass Orchard', 'Up'),
            played: fc.boolean(),
          }),
          { maxLength: 6, minLength: 1 },
        ),
        async (films) => {
          db.reset();
          const disney = fakeDisney();
          vi.stubGlobal('fetch', disney.fetch);
          disney.seedNavigation();
          disney.addSeries('series-x', 'X', [1]);
          disney.addToHome(
            ...films.map(({ name }, index) => filmTile(`film-${index}`, name)),
          );
          const played = films.flatMap(({ played }, index) =>
            played ? [index] : [],
          );
          for (const index of played) {
            disney.play(pidOf(`film-${index}`), {
              percent: 100,
              playhead: 0,
              secondsRemaining: 0,
              // a minute apart, the later film the later play
              timestamp: new Date(AT + index * 60_000)
                .toISOString()
                .replace('.000', ''),
            });
          }
          expect(await readKeys()).toEqual(
            played.reverse().map((index) => `film-${index}`),
          );
        },
      ),
      { numRuns: 30, seed: 20261205 },
    );
  });
});
