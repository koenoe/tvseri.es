import {
  CONNECTION_SERVICES,
  PLEX_PROVIDER_NAME,
  syncTagPrefix,
  WATCH_SOURCES,
  type WatchSource,
  watchSourceOf,
} from '@tvseri.es/schemas';
import fc from 'fast-check';
import { expect, it } from 'vitest';

import { db } from './db';
import { request } from './request';
import { seedUser, USER_ID } from './seed';
import { withStream } from './stream';

/**
 * History invariant history-29: Came from's counters follow the stored
 * items. Any run of marks, source changes and unmarks, delivered through
 * the watched stream, leaves each counter at the number of regular
 * episodes `watchSourceOf` puts in its bucket.
 */

fc.configureGlobal({ numRuns: 30, seed: 20261130 });

const SHOW = 4400;
const pad = (value: number) => String(value).padStart(3, '0');

type Fields = Readonly<{
  importId?: string;
  source?: WatchSource;
  watchProviderName?: string | null;
}>;

/** What a validated write can store about where a watch came from */
const fieldsArb: fc.Arbitrary<Fields> = fc.record(
  {
    importId: fc.oneof(
      fc.uuid(),
      fc
        .tuple(fc.constantFrom(...CONNECTION_SERVICES), fc.uuid())
        .map(([service, id]) => `${syncTagPrefix(service)}${id}`),
    ),
    source: fc.constantFrom(...WATCH_SOURCES),
    watchProviderName: fc.constantFrom(PLEX_PROVIDER_NAME, 'Netflix', null),
  },
  { requiredKeys: [] },
);

/** Episode `n` of SHOW in season `season` (0: a special) */
const record = (season: number, n: number, fields: Fields) => ({
  episodeNumber: n,
  episodeTitle: `Episode ${n}`,
  gsi1pk: `USER#${USER_ID}#SERIES#${SHOW}`,
  gsi1sk: `S${pad(season)}#E${pad(n)}`,
  gsi2pk: `USER#${USER_ID}#WATCHED`,
  gsi2sk: Date.UTC(2025, 0, n),
  pk: `USER#${USER_ID}`,
  posterPath: '/p.jpg',
  runtime: 30,
  seasonNumber: season,
  seriesId: SHOW,
  sk: `SERIES#${SHOW}#S${pad(season)}#E${pad(n)}`,
  slug: 'show',
  title: 'Show',
  userId: USER_ID,
  watchedAt: Date.UTC(2025, 0, n),
  watchProviderLogoPath: null,
  ...fields,
});

const episodeArb = fc.record({
  n: fc.integer({ max: 12, min: 1 }),
  season: fc.constantFrom(0, 1, 1, 2),
});

/** A mark (new or over an existing one: a new source), or an unmark */
const stepArb = fc.oneof(
  fc.record({
    episode: episodeArb,
    fields: fieldsArb,
    kind: fc.constant('put' as const),
  }),
  fc.record({ episode: episodeArb, kind: fc.constant('remove' as const) }),
);

const counts = async () => {
  const response = await request(`/user/${USER_ID}/watched/sources`, {
    as: USER_ID,
  });
  expect(response.status).toBe(200);
  return response.json();
};

/** The counts read from the stored items themselves */
const expectedCounts = () => {
  const sources = Object.fromEntries(
    WATCH_SOURCES.map((source) => [source, 0]),
  ) as Record<WatchSource, number>;
  let unknown = 0;
  for (const item of db.dump('Watched')) {
    if (item.pk !== `USER#${USER_ID}` || item.seasonNumber === 0) {
      continue;
    }
    const source = watchSourceOf(item);
    if (source) {
      sources[source] += 1;
    } else {
      unknown += 1;
    }
  }
  return { sources, unknown };
};

it('history-29: the stream keeps every source counter at the stored items’ count', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.array(fc.tuple(episodeArb, fieldsArb), { maxLength: 8 }),
      fc.array(stepArb, { maxLength: 8, minLength: 1 }),
      async (initial, steps) => {
        db.reset();
        seedUser();
        db.seed(
          'Watched',
          initial.map(([{ n, season }, fields]) => record(season, n, fields)),
        );
        // the first read seeds the counters; from then on the stream keeps them
        expect(await counts()).toEqual(expectedCounts());
        for (const step of steps) {
          const { n, season } = step.episode;
          await withStream(async () => {
            if (step.kind === 'put') {
              db.seed('Watched', [record(season, n, step.fields)]);
            } else {
              db.table('Watched').delete({
                pk: `USER#${USER_ID}`,
                sk: `SERIES#${SHOW}#S${pad(season)}#E${pad(n)}`,
              });
            }
          });
          expect(await counts()).toEqual(expectedCounts());
        }
      },
    ),
  );
});
