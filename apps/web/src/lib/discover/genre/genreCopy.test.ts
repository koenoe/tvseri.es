import { formatGrouped } from '@tvseri.es/utils';
import { describe, expect, it } from 'vitest';

import { GENRE_BEST_VOTES, GENRE_COPY } from './genreCopy';

describe('GENRE_COPY', () => {
  it('says the vote floor the best list is read with', () => {
    expect(GENRE_COPY.bestSubtitle).toContain(
      `${formatGrouped(GENRE_BEST_VOTES)}+ votes`,
    );
  });
});
