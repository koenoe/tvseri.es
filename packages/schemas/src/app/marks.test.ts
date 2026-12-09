import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { AppSeriesMarkInputSchema, AppSeriesMarkResultSchema } from './marks';

const undo = [
  {
    episodes: [
      {
        episodeNumber: 6,
        seasonNumber: 2,
        when: {
          importId: 'netflix-sync:5d0c1a2b-3c4d-4e5f-8a9b-0c1d2e3f4a5b',
          kind: 'restore',
          provider: 'Netflix',
          runtime: 30,
          source: 'netflix-sync',
          watchedAt: Date.UTC(2026, 9, 3),
        },
      },
    ],
    kind: 'mark-episodes',
  },
  { kind: 'prefs', patch: { paused: 'stop' } },
] as const;

describe('AppSeriesMarkResultSchema', () => {
  const field = (key: string) =>
    AppSeriesMarkResultSchema.entries[
      key as keyof typeof AppSeriesMarkResultSchema.entries
    ];

  it('carries Undo as commands the same route takes back', () => {
    for (const command of undo) {
      expect(v.safeParse(AppSeriesMarkInputSchema, command).issues).toBe(
        undefined,
      );
    }
    expect(v.safeParse(field('undo'), undo).success).toBe(true);
    expect(v.safeParse(field('undo'), null).success).toBe(true);
    expect(v.safeParse(field('undo'), [{ kind: 'nope' }]).success).toBe(false);
  });

  it('has a toast of words, or none', () => {
    expect(
      v.safeParse(field('toast'), { title: 'Marked S03E05 · Just now' })
        .success,
    ).toBe(true);
    expect(v.safeParse(field('toast'), null).success).toBe(true);
    expect(v.safeParse(field('toast'), { title: 1 }).success).toBe(false);
  });

  it('answers the touched seasons, the series and where it now sits', () => {
    expect(Object.keys(AppSeriesMarkResultSchema.entries).sort()).toEqual([
      'placement',
      'seasons',
      'series',
      'toast',
      'undo',
    ]);
  });
});
