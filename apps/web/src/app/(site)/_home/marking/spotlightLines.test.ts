import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { spotlightLineText } from '@/lib/home/spotlightLineText';
import { SpotlightLinesSchema } from './spotlightLines';

describe('spotlightLineText', () => {
  it('writes the personal lines', () => {
    expect(spotlightLineText({ kind: 'favorite', title: 'Severance' })).toBe(
      'Like Severance, which you favourited',
    );
    expect(spotlightLineText({ kind: 'finished', title: 'The Bear' })).toBe(
      'Like The Bear, which you finished',
    );
    expect(
      spotlightLineText({ kind: 'up-to-date', title: 'Slow Horses' }),
    ).toBe('Like Slow Horses, which you are up to date with');
    expect(
      spotlightLineText({ genre: 'Sci-Fi & Fantasy', kind: 'top-rated' }),
    ).toBe('Top rated in Sci-Fi & Fantasy that you haven’t seen');
  });
});

describe('SpotlightLinesSchema', () => {
  it('reads one line or none per show; a kind this page doesn’t know is none, so the hook line shows', () => {
    expect(
      v.parse(SpotlightLinesSchema, {
        lines: {
          1: { kind: 'favorite', title: 'Severance' },
          2: null,
          3: { kind: 'rewatched', title: 'The Bear' },
          4: { genre: 'Drama', kind: 'top-rated' },
        },
      }),
    ).toEqual({
      lines: {
        1: { kind: 'favorite', title: 'Severance' },
        2: null,
        3: null,
        4: { genre: 'Drama', kind: 'top-rated' },
      },
    });
  });

  it('refuses an answer that is no lines at all', () => {
    expect(v.is(SpotlightLinesSchema, { error: 'Unauthorized' })).toBe(false);
    expect(v.is(SpotlightLinesSchema, { lines: 'none' })).toBe(false);
  });
});
