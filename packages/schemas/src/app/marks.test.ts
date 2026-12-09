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

describe('AppSeriesMarkInputSchema’s via', () => {
  const commands = [
    {
      episodes: [{ episodeNumber: 5, seasonNumber: 3, when: { kind: 'now' } }],
      kind: 'mark-episodes',
    },
    {
      episodes: [{ episodeNumber: 5, seasonNumber: 3 }],
      kind: 'unmark-episodes',
    },
    { kind: 'mark-scope', when: { kind: 'unknown' } },
    { kind: 'unmark-scope', seasonNumber: 2 },
    { kind: 'mark-next' },
    { kind: 'set-in-list', list: 'watchlist', value: true },
    { kind: 'prefs', patch: { paused: 'stop' } },
  ] as const;

  const parses = (via: unknown) =>
    commands.map(
      (command) =>
        v.safeParse(AppSeriesMarkInputSchema, { ...command, via }).success,
    );

  it('takes every press on every command, and none at all', () => {
    const presses = [
      { press: 'markSeen' },
      { press: 'markNext' },
      { press: 'beforeToo' },
      {
        press: 'markUpTo',
        upTo: { episodeNumber: 5, seasonNumber: 3 },
        when: 'yesterday',
      },
      { press: 'markEpisodes', when: 'weekend' },
      { press: 'markEpisodes', seasonNumber: 3, when: 'release' },
      { press: 'markEpisodes', when: 'day', wholeSeries: true },
    ];
    for (const via of presses) {
      expect(parses(via)).toEqual(commands.map(() => true));
    }
    for (const command of commands) {
      expect(v.safeParse(AppSeriesMarkInputSchema, command).success).toBe(true);
    }
  });

  it('refuses an unknown press, an unknown when and extra keys', () => {
    const refused = [
      { press: 'paintRun' },
      { press: 'markSeen', when: 'now' },
      { press: 'markEpisodes', when: 'tomorrow' },
      { press: 'markEpisodes' },
      { press: 'markEpisodes', when: 'now', wholeSeries: false },
      { press: 'markEpisodes', seasonNumber: -1, when: 'now' },
      { press: 'markUpTo', when: 'now' },
      {
        press: 'markUpTo',
        upTo: { episodeNumber: 5, extra: 1, seasonNumber: 3 },
        when: 'now',
      },
      'markSeen',
      null,
    ];
    for (const via of refused) {
      expect(parses(via)).toEqual(commands.map(() => false));
    }
  });
});
