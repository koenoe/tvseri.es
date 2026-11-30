import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { type Marker, playsOf } from './plays';

/**
 * Shapes as the markers service sends them (research, 30 Nov 2026): seconds,
 * an ISO `created`, a urn per video. The ids are made up.
 */

const T0 = Date.parse('2026-11-29T21:48:24.059Z');
const MIN = 60_000;
const IMPORT = Date.parse('2022-09-02T22:55:43.734Z');

const marker = (
  n: number,
  position: number,
  runtime: number,
  created: number,
  kind: 'episode' | 'feature' = 'episode',
): Marker => ({
  created,
  key: `urn:hbo:${kind}:video-${n}`,
  position,
  runtime,
  videoId: `video-${n}`,
});

describe('playsOf', () => {
  it('drops a start under a minute: an autoplayed preview', () => {
    expect(
      playsOf([marker(1, 2, 3618, T0), marker(2, 59, 3000, T0 - MIN)]),
    ).toEqual([]);
    expect(playsOf([marker(3, 60, 3000, T0)])).toHaveLength(1);
  });

  it('counts a play within 300 seconds of the end as finished: the credits', () => {
    // Big Little Lies stops 150–190 s before the end at 91–94 %
    const [play] = playsOf([marker(1, 2774, 2944, T0)]);
    expect(play).toMatchObject({ finished: true });
    const [short] = playsOf([marker(2, 2600, 2944, T0)]);
    expect(short).toMatchObject({ finished: false });
  });

  it('counts a play at 95 % or more as finished, even far from the end', () => {
    const [long] = playsOf([marker(1, 7420, 7809, T0)]);
    expect(long).toMatchObject({ finished: true });
    const [under] = playsOf([marker(2, 7400, 7809, T0)]);
    expect(under).toMatchObject({ finished: false });
  });

  it('can’t call a play without a runtime finished', () => {
    expect(playsOf([marker(1, 3000, 0, T0)])).toMatchObject([
      { finished: false },
    ]);
  });

  it('dates a play by its marker, newest first', () => {
    const plays = playsOf([
      marker(1, 3000, 3060, T0 - 2 * MIN),
      marker(2, 3000, 3060, T0),
      marker(3, 3000, 3060, T0 - MIN),
    ]);
    expect(plays.map(({ videoId }) => videoId)).toEqual([
      'video-2',
      'video-3',
      'video-1',
    ]);
    expect(plays[0]).toMatchObject({
      dateKnown: true,
      key: 'urn:hbo:episode:video-2',
      watchedAt: T0,
    });
  });

  describe('a timestamp shared by five or more titles is an import, not a watch', () => {
    const imported = (
      finished: number,
      unfinished: number,
      previews: number,
    ) => [
      ...Array.from({ length: finished }, (_, at) =>
        marker(at, 3700, 3772, IMPORT),
      ),
      ...Array.from({ length: unfinished }, (_, at) =>
        marker(100 + at, 349, 3403, IMPORT),
      ),
      ...Array.from({ length: previews }, (_, at) =>
        marker(200 + at, 8, 3453, IMPORT),
      ),
    ];

    it('keeps only its finished plays, without a date', () => {
      const plays = playsOf(imported(3, 2, 0));
      expect(plays).toHaveLength(3);
      for (const play of plays) {
        expect(play).toMatchObject({ dateKnown: false, finished: true });
      }
    });

    // Counted before previews are dropped: the import holds starts too
    it('counts its previews towards the five', () => {
      expect(playsOf(imported(3, 0, 2))).toMatchObject([
        { dateKnown: false },
        { dateKnown: false },
        { dateKnown: false },
      ]);
    });

    it('trusts a timestamp four titles share', () => {
      expect(
        playsOf(imported(2, 2, 0)).filter(({ dateKnown }) => dateKnown),
      ).toHaveLength(4);
    });
  });

  it('never keeps a play under a minute, a known date for an import or an unfinished import (property)', () => {
    const markerArb = fc.record({
      created: fc.constantFrom(IMPORT, T0, T0 - MIN, T0 - 2 * MIN),
      n: fc.nat({ max: 40 }),
      position: fc.nat({ max: 4000 }),
      runtime: fc.nat({ max: 4000 }),
    });
    fc.assert(
      fc.property(fc.array(markerArb, { maxLength: 30 }), (raw) => {
        const markers = [
          ...new Map(
            raw.map(({ created, n, position, runtime }) => [
              n,
              marker(n, position, runtime, created),
            ]),
          ).values(),
        ];
        const plays = playsOf(markers);
        const sharing = (at: number) =>
          markers.filter(({ created }) => created === at).length;
        for (const play of plays) {
          const source = markers.find(({ key }) => key === play.key);
          expect(source?.position).toBeGreaterThanOrEqual(60);
          if (sharing(play.watchedAt) >= 5) {
            expect(play).toMatchObject({ dateKnown: false, finished: true });
          } else {
            expect(play.dateKnown).toBe(true);
          }
        }
        const times = plays.map(({ watchedAt }) => watchedAt);
        expect(times).toEqual([...times].sort((a, b) => b - a));
      }),
      { seed: 20261130 },
    );
  });
});
