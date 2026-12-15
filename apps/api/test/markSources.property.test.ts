import {
  CONNECTION_SERVICES,
  syncTagPrefix,
  WATCH_SOURCES,
  type WatchSource,
  watchSourceOf,
} from '@tvseri.es/schemas';
import fc from 'fast-check';
import { beforeEach, describe, expect, it } from 'vitest';

import { recordMarks } from '@/lib/watchLog';

import { db } from './db';
import { fakeShow } from './fixtures/tmdb';
import { request } from './request';
import { OTHER_USER_ID, seedUser, USER_ID } from './seed';

fc.configureGlobal({ numRuns: 40, seed: 20261130 });

const SHOW = 4242;
const pad = (value: number) => String(value).padStart(3, '0');
const tvSeries = {
  id: SHOW,
  posterPath: '/p.jpg',
  slug: 'show',
  title: 'Show',
};

const episode = (n: number) => ({
  airDate: '2020-01-01',
  episodeNumber: n,
  runtime: 30,
  seasonNumber: 1,
  stillPath: null,
  title: `E${n}`,
});

const importId = fc.oneof(
  fc.uuid({ version: 4 }),
  fc
    .tuple(fc.constantFrom(...CONNECTION_SERVICES), fc.uuid({ version: 4 }))
    .map(([service, id]) => `${syncTagPrefix(service)}${id}`),
);

/** An earlier record of episode `n`, as some writer stored it */
const earlier = fc.record(
  {
    importId,
    source: fc.constantFrom(...WATCH_SOURCES),
    watchProviderName: fc.constantFrom('Plex', 'Netflix', null),
  },
  { requiredKeys: [] },
);

const storedRow = (n: number, fields: Readonly<Record<string, unknown>>) => ({
  ...fields,
  episodeNumber: n,
  gsi1pk: `USER#${USER_ID}#SERIES#${SHOW}`,
  gsi1sk: `S001#E${pad(n)}`,
  gsi2pk: `USER#${USER_ID}#WATCHED`,
  gsi2sk: Date.UTC(2024, 0, n),
  pk: `USER#${USER_ID}`,
  runtime: 30,
  seasonNumber: 1,
  seriesId: SHOW,
  sk: `SERIES#${SHOW}#S001#E${pad(n)}`,
  title: 'Show',
  userId: USER_ID,
  watchedAt: Date.UTC(2024, 0, n),
});

const storedSource = (n: number) =>
  db
    .dump('Watched')
    .find((item) => item.sk === `SERIES#${SHOW}#S001#E${pad(n)}`)?.source;

// A write stores the show and its episodes as TMDB has them
beforeEach(() => {
  fakeShow({ id: SHOW, seasons: [{ airDate: '2020-01-01', episodes: 5 }] });
});

describe('the source each writer stores (marking-16)', () => {
  it('a viewer mark: new is here, a new date keeps the record’s own', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.option(earlier, { nil: null }), {
          maxLength: 5,
          minLength: 1,
        }),
        async (records) => {
          db.reset();
          seedUser();
          db.seed(
            'Watched',
            records.flatMap((fields, i) =>
              fields ? [storedRow(i + 1, fields)] : [],
            ),
          );
          const response = await request(`/user/${USER_ID}/watched/batch`, {
            as: USER_ID,
            body: records.map((_, i) => ({
              episode: episode(i + 1),
              tvSeries,
              userId: USER_ID,
              watchedAt: Date.UTC(2025, 5, 1),
              watchProvider: null,
            })),
            method: 'POST',
          });
          expect(response.status).toBe(201);
          records.forEach((fields, i) => {
            // an older record's is read from it (`watchSourceOf`), never `here`
            expect(storedSource(i + 1)).toBe(
              fields ? watchSourceOf(fields) : 'here',
            );
          });
        },
      ),
    );
  });

  it('a restore: the source it was sent, else the one its import id names', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record(
            { importId, source: fc.constantFrom(...WATCH_SOURCES) },
            { requiredKeys: [] },
          ),
          { maxLength: 4, minLength: 1 },
        ),
        async (restores) => {
          db.reset();
          seedUser();
          const response = await request(
            `/user/${USER_ID}/watched/batch?restore=true`,
            {
              as: USER_ID,
              body: restores.map((fields, i) => ({
                ...fields,
                episode: episode(i + 1),
                tvSeries,
                userId: USER_ID,
                watchedAt: Date.UTC(2025, 5, 1),
                watchProvider: null,
              })),
              method: 'POST',
            },
          );
          expect(response.status).toBe(201);
          restores.forEach((fields, i) => {
            expect(storedSource(i + 1)).toBe(
              fields.source ?? watchSourceOf({ importId: fields.importId }),
            );
          });
        },
      ),
    );
  });

  it('an import stores what its import id names, a scrobble stores plex', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(importId, { maxLength: 4, minLength: 1 }),
        fc.boolean(),
        async (ids, scrobble) => {
          db.reset();
          seedUser();
          await recordMarks(
            USER_ID,
            ids.map((id, i) => ({
              episode: episode(i + 1),
              importId: id,
              tvSeries,
              watchedAt: Date.UTC(2025, 5, 1),
            })),
            scrobble ? { writer: 'scrobble' } : { writer: 'import' },
          );
          ids.forEach((id, i) => {
            expect(storedSource(i + 1)).toBe(
              scrobble ? 'plex' : watchSourceOf({ importId: id }),
            );
          });
        },
      ),
    );
  });
});

const MEMBER_FIELDS = new Set([
  'dateUnknown',
  'episodeAirDate',
  'episodeNumber',
  'episodeStillImage',
  'episodeStillPath',
  'episodeTitle',
  'posterImage',
  'posterPath',
  'runtime',
  'seasonNumber',
  'seriesId',
  'slug',
  'title',
  'userId',
  'watchedAt',
  'watchProviderLogoImage',
  'watchProviderLogoPath',
  'watchProviderName',
  'source',
]);

describe('another member reads someone’s watches (marking-18)', () => {
  it('sees the member fields and where each came from, never an import id', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(earlier, { maxLength: 5, minLength: 1 }),
        fc.constantFrom(
          `/user/${USER_ID}/watched`,
          `/user/${USER_ID}/watched/series/${SHOW}`,
          `/user/${USER_ID}/watched/series/${SHOW}?view=track`,
        ),
        async (records, path) => {
          db.reset();
          seedUser();
          seedUser({ id: OTHER_USER_ID });
          db.seed(
            'Watched',
            records.map((fields, i) => storedRow(i + 1, fields)),
          );
          const read = async (as: string) => {
            const response = await request(path, { as });
            expect(response.status).toBe(200);
            const body = (await response.json()) as
              | ReadonlyArray<Record<string, unknown>>
              | { items: ReadonlyArray<Record<string, unknown>> };
            return 'items' in body ? body.items : body;
          };
          const member = await read(OTHER_USER_ID);
          expect(member).toHaveLength(records.length);
          for (const item of member) {
            for (const key of Object.keys(item)) {
              expect(MEMBER_FIELDS.has(key)).toBe(true);
            }
            const n = item.episodeNumber as number;
            expect(item.source).toBe(
              watchSourceOf(records[n - 1]!) satisfies WatchSource | undefined,
            );
          }
          // the owner keeps the import id (their Undo reads it)
          const owner = await read(USER_ID);
          for (const item of owner) {
            const n = item.episodeNumber as number;
            expect(item.importId).toBe(records[n - 1]!.importId);
          }
          // signed out, a profile's watches aren't read
          const anonymous = await request(path);
          expect(anonymous.status).toBe(401);
        },
      ),
      { numRuns: 30 },
    );
  });
});
