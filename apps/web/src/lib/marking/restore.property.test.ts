import {
  CreateWatchedItemBatchSchema,
  type Episode,
  episodeCode,
  MAX_EPISODES_PER_MARK_ACTION,
  MarkEpisodesInputSchema,
  type MarkWhen,
  MIN_WATCHED_AT,
  type RestoreWhen,
  WATCHED_BATCH_MAX,
  type WatchProvider,
} from '@tvseri.es/schemas';
import fc from 'fast-check';
import * as v from 'valibot';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: () => false,
}));

import { callsFor, type MarkingActions, markCalls } from './chain';
import { chunk, toBatchItems } from './server/batch';
import { recordsFrom } from './state';
import { codeIn, NOW, seasons, storedItem } from './testing/arbitraries';
import type { EpisodeRef, MarkingOp, WatchRecord } from './types';

fc.configureGlobal({ numRuns: 150, seed: 20261130 });

type MarkInput = Readonly<{
  episodes: ReadonlyArray<EpisodeRef & Readonly<{ when: { kind: string } }>>;
  seriesId: number;
}>;

/** Server actions that record what they are called with and answer ok */
const recordingActions = () => {
  const ok = (data: unknown) => Promise.resolve({ data, ok: true as const });
  const actions = {
    markEpisodes: vi.fn((_input: MarkInput) => ok({ watched: [] })),
    setInList: vi.fn(() => ok(undefined)),
    unmarkEpisodes: vi.fn(() => ok(undefined)),
    updateSeriesPrefs: vi.fn(
      (_id: number, patch: { skip?: ReadonlyArray<string> }) =>
        ok({ skipped: patch.skip ?? [] }),
    ),
  };
  return { actions, typed: actions as unknown as MarkingActions };
};

/** What callsFor sends to markEpisodes for `ops` */
const sentMarks = async (ops: ReadonlyArray<MarkingOp>) => {
  const { actions, typed } = recordingActions();
  for (const send of callsFor(typed, 42, ops)) {
    await send();
  }
  return actions.markEpisodes.mock.calls.map(([input]) => input);
};

const markOp = fc
  .array(storedItem, { maxLength: 6, minLength: 1 })
  .map((items): MarkingOp => ({ kind: 'mark', records: recordsFrom(items) }));

const op: fc.Arbitrary<MarkingOp> = seasons.chain((list) =>
  fc.oneof(
    markOp,
    fc.record({
      codes: fc.array(codeIn(list), { maxLength: 4, minLength: 1 }),
      kind: fc.constantFrom('unmark', 'skip', 'unskip'),
    }),
    fc.record({
      kind: fc.constant('list'),
      list: fc.constantFrom('favorites', 'watchlist'),
      value: fc.boolean(),
    }),
  ),
);

const PLEX: WatchProvider = {
  id: 1,
  logo: '',
  logoPath: '/plex.png',
  name: 'Plex',
};
const NETFLIX: WatchProvider = {
  id: 8,
  logo: '',
  logoPath: '/netflix.png',
  name: 'Netflix',
};
const SERIES = { id: 42, posterPath: '/p.jpg', slug: 'show', title: 'Show' };

/** TMDB's episode now: listed (with its current runtime) or dropped */
const tmdbRuntime = fc.option(fc.integer({ max: 2000, min: 0 }), {
  nil: undefined,
});

const episodeOf = (ref: EpisodeRef, runtime: number) =>
  ({
    airDate: '2020-01-01',
    episodeNumber: ref.episodeNumber,
    hasAired: true,
    runtime,
    seasonNumber: ref.seasonNumber,
    stillPath: '',
    title: 'Pilot',
  }) as Episode;

describe('Undo of an unmark (marking-19, marking-20)', () => {
  it('sends every record it holds as a valid mark request of restores only', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(op, { maxLength: 4 }), async (ops) => {
        const sent = await sentMarks(ops);
        for (const input of sent) {
          // one out-of-range field would refuse the whole Undo as 'invalid'
          expect(v.safeParse(MarkEpisodesInputSchema, input).issues).toBe(
            undefined,
          );
          expect(input.episodes.every((e) => e.when.kind === 'restore')).toBe(
            true,
          );
        }
        const records = ops.flatMap((each) =>
          each.kind === 'mark' ? Object.keys(each.records) : [],
        );
        expect(sent.flatMap((input) => input.episodes)).toHaveLength(
          records.length,
        );
      }),
    );
  });

  it('puts back date, no-date flag, source and import exactly, the provider only when known', async () => {
    await fc.assert(
      fc.asyncProperty(markOp, tmdbRuntime, async (mark, runtime) => {
        const [input] = await sentMarks([mark]);
        const records = (mark as Extract<MarkingOp, { kind: 'mark' }>).records;
        const items = toBatchItems({
          episodes: input!.episodes as ReadonlyArray<
            EpisodeRef & Readonly<{ when: RestoreWhen }>
          >,
          hasAired: () => false,
          knownProviders: [PLEX, NETFLIX],
          lookup: (ref) =>
            runtime === undefined ? undefined : episodeOf(ref, runtime),
          now: NOW,
          series: SERIES,
          userId: 'user',
          watchProvider: null,
        });
        // a restore skips the lookup and aired checks: nothing is left out
        expect(items).toHaveLength(Object.keys(records).length);
        for (const part of chunk(items)) {
          expect(v.safeParse(CreateWatchedItemBatchSchema, part).issues).toBe(
            undefined,
          );
        }
        for (const item of items) {
          const record = records[episodeCode(item.episode)] as WatchRecord;
          expect(item.watchedAt).toBe(record.watchedAt);
          expect(item.dateUnknown).toBe(record.dateUnknown);
          expect(item.source).toBe(record.source);
          expect(item.importId).toBe(record.importId);
          const known = [PLEX, NETFLIX].find((p) => p.name === record.provider);
          expect(item.watchProvider ?? null).toEqual(known ?? null);
          expect(item.episode.runtime).toBe(
            Math.min(1440, runtime ?? record.runtime),
          );
        }
      }),
    );
  });
});

const markWhen: fc.Arbitrary<MarkWhen> = fc.oneof(
  fc.constant({ kind: 'now' as const }),
  fc.constant({ kind: 'unknown' as const }),
  fc.record({
    kind: fc.constant('date' as const),
    watchedAt: fc.integer({ max: NOW, min: MIN_WATCHED_AT }),
  }),
  fc.record({
    kind: fc.constant('release' as const),
    tzOffsetMinutes: fc.integer({ max: 840, min: -840 }),
  }),
);

const airDate = fc.oneof(
  fc.constant(''),
  fc
    .date({
      max: new Date(NOW + 400 * 86_400_000),
      min: new Date(Date.UTC(1990, 0, 1)),
      noInvalidDate: true,
    })
    .map((date) => date.toISOString().slice(0, 10)),
);

describe('toBatchItems (marking-21)', () => {
  it('turns any valid mark request into batch items the API takes', () => {
    const episode = fc.record({
      airDate,
      episodeNumber: fc.integer({ max: 9999, min: 0 }),
      runtime: fc.integer({ max: 5000, min: -5 }),
      seasonNumber: fc.integer({ max: 999, min: 0 }),
      stillPath: fc.constantFrom('', '/still.jpg'),
      when: markWhen,
    });
    fc.assert(
      fc.property(
        fc.array(episode, { maxLength: 120, minLength: 1 }),
        (episodes) => {
          const input = { episodes, seriesId: 42 };
          expect(v.safeParse(MarkEpisodesInputSchema, input).success).toBe(
            true,
          );
          const byCode = new Map(episodes.map((e) => [episodeCode(e), e]));
          const items = toBatchItems({
            episodes,
            hasAired: () => true,
            knownProviders: [],
            lookup: (ref) => {
              const known = byCode.get(episodeCode(ref))!;
              return {
                ...episodeOf(ref, known.runtime),
                airDate: known.airDate,
                stillPath: known.stillPath,
              };
            },
            now: NOW,
            series: SERIES,
            userId: 'user',
            watchProvider: NETFLIX,
          });
          expect(items).toHaveLength(episodes.length);
          const parts = chunk(items);
          for (const part of parts) {
            expect(part.length).toBeLessThanOrEqual(WATCHED_BATCH_MAX);
            expect(v.safeParse(CreateWatchedItemBatchSchema, part).issues).toBe(
              undefined,
            );
          }
          for (const item of items) {
            expect(item.watchedAt).toBeGreaterThanOrEqual(MIN_WATCHED_AT);
            expect(item.watchedAt).toBeLessThanOrEqual(NOW);
            expect(item.episode.stillPath).not.toBe('');
          }
        },
      ),
    );
  });

  it('splits a long mark into requests one action takes', () => {
    fc.assert(
      fc.property(fc.integer({ max: 4500, min: 1 }), (count) => {
        const { actions, typed } = recordingActions();
        const episodes = Array.from({ length: count }, (_, index) => ({
          episodeNumber: index,
          seasonNumber: 1,
          when: { kind: 'now' as const },
        }));
        const sends = markCalls(typed, 42, episodes);
        for (const send of sends) {
          void send();
        }
        const sizes = actions.markEpisodes.mock.calls.map(
          ([input]) => input.episodes.length,
        );
        expect(Math.max(...sizes)).toBeLessThanOrEqual(
          MAX_EPISODES_PER_MARK_ACTION,
        );
        expect(sizes.reduce((sum, size) => sum + size, 0)).toBe(count);
      }),
      { numRuns: 20 },
    );
  });
});
