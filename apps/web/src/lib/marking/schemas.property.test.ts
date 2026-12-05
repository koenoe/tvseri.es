import {
  EPISODE_CODE_PATTERN,
  episodeCode,
  WATCH_SOURCES,
} from '@tvseri.es/schemas';
import fc from 'fast-check';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { SeriesSeedSchema } from './schemas';
import type { SeriesSeed } from './types';

/**
 * Past bug 68db60d00: one skipped code that is no episode failed the whole
 * seed, so a newer API's answer took the show's marks off the page.
 */

const RUNS = { numRuns: 300, seed: 20261205 } as const;

const codeArb = fc
  .record({
    episodeNumber: fc.integer({ max: 120, min: 1 }),
    seasonNumber: fc.integer({ max: 12, min: 0 }),
  })
  .map(episodeCode);

/** What a newer API may put among the skipped codes */
const junkArb = fc.oneof(
  fc
    .string({ maxLength: 8 })
    .filter((text) => !EPISODE_CODE_PATTERN.test(text)),
  fc.integer(),
  fc.constant(null),
  fc.record({ code: codeArb }),
);

const recordArb = fc.record({
  episodeNumber: fc.integer({ max: 20, min: 1 }),
  seasonNumber: fc.integer({ max: 4, min: 0 }),
  source: fc.option(fc.constantFrom(...WATCH_SOURCES), { nil: undefined }),
  watchedAt: fc.nat(),
});

const seedArb = fc.record({
  seasons: fc.array(
    fc.record({
      airedEpisodeCount: fc.nat({ max: 20 }),
      episodeCount: fc.nat({ max: 20 }),
      seasonNumber: fc.integer({ max: 4, min: 1 }),
    }),
    { maxLength: 3 },
  ),
  skipped: fc.array(codeArb, { maxLength: 5 }),
  watched: fc.array(recordArb, { maxLength: 5 }),
});

/** Where among the codes the junk goes, and what it is */
const noiseArb = fc.array(fc.tuple(fc.nat(), junkArb), { maxLength: 4 });

const seedOf = ({
  seasons,
  skipped,
  watched,
}: Readonly<{
  seasons: SeriesSeed['seasons'];
  skipped: ReadonlyArray<unknown>;
  watched: ReadonlyArray<Readonly<Record<string, unknown>>>;
}>) => ({
  over: false,
  seasons,
  seriesId: 1,
  status: {
    isFavorited: false,
    isWatchlisted: false,
    prefs: { firstTrackingAnsweredAt: null, neverAskBefore: false, skipped },
  },
  watched: watched.map((record) =>
    record.source === undefined ? { ...record, source: undefined } : record,
  ),
});

describe('SeriesSeedSchema (property)', () => {
  it('marking-50: a newer API’s codes and sources this page doesn’t know drop only themselves, never the show’s other marks', () => {
    fc.assert(
      fc.property(
        seedArb,
        noiseArb,
        fc.array(fc.boolean(), { maxLength: 5 }),
        (seed, noise, newSource) => {
          const skipped: unknown[] = [...seed.skipped];
          for (const [at, junk] of noise) {
            skipped.splice(at % (skipped.length + 1), 0, junk);
          }
          const watched = seed.watched.map((record, index) =>
            newSource[index] ? { ...record, source: 'a-new-service' } : record,
          );
          const read = v.safeParse(
            SeriesSeedSchema,
            seedOf({ seasons: seed.seasons, skipped, watched }),
          );
          expect(read.success).toBe(true);
          expect(read.output).toEqual(
            seedOf({
              seasons: seed.seasons,
              skipped: seed.skipped,
              watched: seed.watched.map((record, index) =>
                newSource[index] ? { ...record, source: undefined } : record,
              ),
            }),
          );
        },
      ),
      RUNS,
    );
  });
});
