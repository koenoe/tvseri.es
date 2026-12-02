import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { PageRead, ReadFailure } from '@/lib/connections/reader';

import { db } from '../../../test/db';
import { BEARER, fakeHbo } from '../../../test/fakeHbo';
import { hbomaxReader } from './reader';

/**
 * The reader against the recorded service, whose markers read only the
 * first 150 ids of a call: whatever the catalogue's size and wherever a
 * played id falls in it, the play is read, and the history comes back
 * newest first.
 */

vi.mock('@tvseri.es/utils', async (original) => ({
  ...(await original<typeof import('@tvseri.es/utils')>()),
  sleep: async () => {},
}));
vi.mock('@/lib/connections/pace', () => ({
  createPacer: () => async () => {},
}));

afterEach(() => {
  vi.unstubAllGlobals();
});

const T0 = Date.parse('2026-11-29T21:48:24.059Z');
const LISTED = Date.parse('2025-10-25T23:00:00Z');

type Done = Exclude<PageRead, Readonly<{ walking: unknown }>>;

const readAll = async (): Promise<Done | ReadFailure> => {
  for (let step = 0; step < 50; step++) {
    const open = await hbomaxReader.open(BEARER, 'profile-alex');
    if (!open.ok) {
      return open;
    }
    const read = await open.session.readPage(0, { hasTime: () => true });
    if (!read.ok || !('walking' in read)) {
      return read;
    }
  }
  throw new Error('never ready');
};

describe('hbomaxReader (property)', () => {
  it('finds every play wherever its id falls in the catalogue, newest first', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 700, min: 1 }),
        fc.uniqueArray(
          fc.record({ at: fc.nat({ max: 699 }), minutesAgo: fc.nat(10_000) }),
          { maxLength: 8, minLength: 1, selector: ({ at }) => at },
        ),
        async (size, raw) => {
          db.reset();
          const hbo = fakeHbo();
          vi.stubGlobal('fetch', hbo.fetch);
          hbo.state.shows.set('show', 'Succession');
          const plays = raw.filter(({ at }) => at < size);
          for (let at = 0; at < size; at++) {
            const id = `video-${String(at).padStart(4, '0')}`;
            hbo.state.videos.push({
              episodeNumber: at + 1,
              firstAvailable: LISTED,
              id,
              name: `Episode ${at + 1}`,
              seasonNumber: 1,
              showId: 'show',
              videoType: 'EPISODE',
            });
            const play = plays.find((each) => each.at === at);
            if (play) {
              hbo.state.markers.set(id, {
                created: new Date(T0 - play.minutesAgo * 60_000).toISOString(),
                position: 3300,
                runtime: 3360,
              });
            }
          }
          const read = await readAll();
          if (!read.ok) {
            throw new Error(read.reason);
          }
          const { entries } = read.page;
          expect(entries.map(({ key }) => key).sort()).toEqual(
            plays
              .map(
                ({ at }) =>
                  `urn:hbo:episode:video-${String(at).padStart(4, '0')}`,
              )
              .sort(),
          );
          const times = entries.map(({ watchedAt }) => watchedAt);
          expect(times).toEqual([...times].sort((a, b) => b - a));
        },
      ),
      { numRuns: 25, seed: 20261130 },
    );
  });
});
