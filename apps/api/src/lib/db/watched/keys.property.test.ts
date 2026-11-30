import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { EPISODE_SK, episodeSk } from './keys';

fc.configureGlobal({ numRuns: 500, seed: 20261130 });

describe('an episode’s sort key (property)', () => {
  it('reads back the series, season and episode it was written with', () => {
    fc.assert(
      fc.property(
        fc.integer({ max: 2_000_000_000, min: 1 }),
        fc.integer({ max: 999, min: 0 }),
        fc.integer({ max: 9999, min: 0 }),
        (seriesId, season, episode) => {
          const parts = EPISODE_SK.exec(episodeSk(seriesId, season, episode));
          expect(parts && [1, 2, 3].map((at) => Number(parts[at]))).toEqual([
            seriesId,
            season,
            episode,
          ]);
        },
      ),
    );
  });
});
