import { DURATION_TILES, genreLine, LANDING_SLUGS } from '@tvseri.es/constants';
import { DURATION_BUCKETS } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

describe('Discover constants parity', () => {
  it('defines a non-empty genre line for every genre landing slug', () => {
    for (const slug of LANDING_SLUGS.genre) {
      expect(genreLine(slug)?.trim().length).toBeGreaterThan(0);
    }
  });

  it('defines a duration tile entry for every duration bucket', () => {
    for (const bucket of DURATION_BUCKETS) {
      const entry = DURATION_TILES[bucket];
      expect(entry.name.trim().length).toBeGreaterThan(0);
      expect(entry.about.trim().length).toBeGreaterThan(0);
      expect(entry.line.trim().length).toBeGreaterThan(0);
      expect(entry.range.trim().length).toBeGreaterThan(0);
    }
  });
});
