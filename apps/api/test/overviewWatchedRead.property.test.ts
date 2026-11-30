import fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { db } from './db';
import { fakeShow } from './fixtures/tmdb';
import { episodes, seedLibrary, seedWatched } from './library';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

fc.configureGlobal({ numRuns: 8, seed: 20261130 });

afterEach(() => vi.restoreAllMocks());

let nextShow = 88_000;

describe('the overview when a Watched read fails (marking-32)', () => {
  it('fails the request instead of drawing the shows as unwatched', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 3, min: 1 }),
        fc.integer({ max: 4, min: 1 }),
        async (shows, watched) => {
          db.reset();
          seedUser();
          const ids = Array.from({ length: shows }, () => {
            nextShow += 1;
            fakeShow({
              id: nextShow,
              seasons: [{ airDate: '2026-01-01', episodes: 6 }],
            });
            seedWatched(USER_ID, nextShow, episodes(1, 1, watched));
            return nextShow;
          });
          seedLibrary(USER_ID, { IN_PROGRESS: ids });
          const send = db.send.bind(db);
          const spy = vi
            .spyOn(db, 'send')
            .mockImplementation(async (command) => {
              const input = (command as { input?: { TableName?: string } })
                .input;
              if (input?.TableName === 'Watched') {
                throw new Error('ProvisionedThroughputExceededException');
              }
              return send(command);
            });
          // restored even when the check fails, so a shrink run never wraps
          // the spy in another one
          try {
            const response = await request('/me/overview', { as: USER_ID });
            expect(response.status).toBeGreaterThanOrEqual(500);
          } finally {
            spy.mockRestore();
          }
        },
      ),
    );
  });
});
