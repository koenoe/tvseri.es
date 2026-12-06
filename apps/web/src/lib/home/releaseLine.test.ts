import type { NewRelease } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { releaseLine } from './releaseLine';

const release = (fields: Partial<NewRelease>) =>
  ({
    date: '2026-12-01',
    kind: 'new-series',
    rank: 1,
    seasonNumber: 1,
    ...fields,
  }) as NewRelease;

describe('releaseLine', () => {
  it('says what premiered when, in the premiere tickets’ words', () => {
    expect(releaseLine(release({}))).toBe('Series premiere · Dec 1');
    expect(releaseLine(release({ kind: 'new-season', seasonNumber: 3 }))).toBe(
      'Season 3 premiere · Dec 1',
    );
  });
});
