import type { EpisodeRef } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createMergeRun } from './toasts';
import type { SeriesBase } from './types';

fc.configureGlobal({ numRuns: 300, seed: 20261130 });

/** A quick mark: which show and episode, and how long after the last one */
const mark = fc.record({
  after: fc.oneof(
    fc.integer({ max: 30_000, min: 0 }),
    fc.integer({ max: 200_000, min: 100_000 }),
  ),
  /** another command came between */
  ended: fc.boolean(),
  /** next to the run (so long runs come up), or anywhere */
  move: fc.constantFrom('up', 'up', 'down', 'jump'),
  ref: fc.record({
    episodeNumber: fc.integer({ max: 6, min: 0 }),
    seasonNumber: fc.integer({ max: 2, min: 0 }),
  }),
  seriesId: fc.constantFrom(1, 2),
});

describe('the merge run (marking-30)', () => {
  it('joins next-door marks of one show and season within 2 minutes, with one Undo to before the first', () => {
    // joins that came more than 2 minutes after the run's first mark: the
    // window runs from the run's last mark
    let outlived = 0;
    fc.assert(
      fc.property(fc.array(mark, { maxLength: 12 }), (generated) => {
        const merge = createMergeRun();
        let now = 0;
        // the model: the run's show, its refs and its starting prior
        let run: {
          seriesId: number;
          refs: EpisodeRef[];
          prior: SeriesBase;
          at: number;
          since: number;
        } | null = null;
        generated.forEach((generatedMark, index) => {
          // a move next to the run marks the episode beside it, in its show
          const head: typeof run = run;
          const each =
            head && generatedMark.move !== 'jump'
              ? {
                  ...generatedMark,
                  ref:
                    generatedMark.move === 'up' ||
                    head.refs[0]!.episodeNumber === 0
                      ? {
                          ...head.refs.at(-1)!,
                          episodeNumber: head.refs.at(-1)!.episodeNumber + 1,
                        }
                      : {
                          ...head.refs[0]!,
                          episodeNumber: head.refs[0]!.episodeNumber - 1,
                        },
                  seriesId: head.seriesId,
                }
              : generatedMark;
          now += each.after;
          if (each.ended) {
            merge.end();
            run = null;
          }
          const prior = { seriesId: index } as unknown as SeriesBase;
          const joined = merge.join(each.seriesId, each.ref, now);
          const current = run as typeof run;
          const first = current?.refs[0];
          const last = current?.refs.at(-1);
          const fits =
            current !== null &&
            current.seriesId === each.seriesId &&
            now - current.at < 120_000 &&
            first!.seasonNumber === each.ref.seasonNumber &&
            (each.ref.episodeNumber === first!.episodeNumber - 1 ||
              each.ref.episodeNumber === last!.episodeNumber + 1);
          if (!fits) {
            expect(joined).toBeNull();
            merge.start(each.seriesId, each.ref, prior, now);
            run = {
              at: now,
              prior,
              refs: [each.ref],
              seriesId: each.seriesId,
              since: now,
            };
            return;
          }
          const refs = [...current!.refs, each.ref].sort(
            (a, b) => a.episodeNumber - b.episodeNumber,
          );
          run = { ...current!, at: now, refs };
          if (now - current!.since >= 120_000) {
            outlived += 1;
          }
          expect(joined?.prior).toBe(current!.prior);
          expect(joined?.refs).toEqual(refs);
          // one season, sorted, no gap
          const numbers = joined!.refs.map((ref) => ref.episodeNumber);
          expect(
            new Set(joined!.refs.map((ref) => ref.seasonNumber)).size,
          ).toBe(1);
          numbers.forEach((number, i) => {
            if (i > 0) {
              expect(number).toBe(numbers[i - 1]! + 1);
            }
          });
        });
      }),
    );
    expect(outlived).toBeGreaterThan(0);
  });
});
