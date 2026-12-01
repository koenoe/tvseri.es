import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { db } from '../../../../test/db';
import { reserveLinkAttempt } from './linkAttempts';

fc.configureGlobal({ seed: 20261130 });

describe('reserveLinkAttempt (property)', () => {
  it('lets a parallel burst through only up to each limit, and a right code gives both slots back', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ max: 30, min: 1 }),
        fc.nat({ max: 5 }),
        // Wrong codes from everyone else this hour: the global limit is 100
        fc.oneof(fc.constant(0), fc.integer({ max: 100, min: 92 })),
        async (burst, right, elsewhere) => {
          db.reset();
          const now = Date.parse('2026-11-19T12:30:00Z');
          const window = Math.floor(now / 3_600_000);
          if (elsewhere > 0) {
            db.seed('Connections', [
              { n: elsewhere, pk: `LINKFAIL#ALL#${window}`, sk: 'LINKFAIL' },
            ]);
          }
          const attempts = await Promise.all(
            Array.from({ length: burst }, () =>
              reserveLinkAttempt('203.0.113.7', now),
            ),
          );
          const reserved = attempts.filter((attempt) => attempt !== null);
          expect(reserved).toHaveLength(Math.min(burst, 10, 100 - elsewhere));
          // An attempt the global limit refused holds no address slot
          const counted = (prefix: string) =>
            Number(
              db
                .dump('Connections')
                .find((item) => String(item.pk).startsWith(prefix))?.n ?? 0,
            );
          expect(counted('LINKFAIL#ADDR#')).toBe(reserved.length);
          expect(counted('LINKFAIL#ALL#')).toBe(elsewhere + reserved.length);
          // Right codes: their slots back, as many again may try
          const given = reserved.slice(0, right);
          await Promise.all(given.map((attempt) => attempt?.release()));
          const again = await Promise.all(
            Array.from({ length: right }, () =>
              reserveLinkAttempt('203.0.113.7', now),
            ),
          );
          const held = reserved.length - given.length;
          expect(again.filter((attempt) => attempt !== null)).toHaveLength(
            Math.min(right, 10 - held, 100 - elsewhere - held),
          );
          for (const item of db.dump('Connections')) {
            const n = Number(item.n);
            expect(n).toBeGreaterThanOrEqual(0);
            expect(n).toBeLessThanOrEqual(
              String(item.pk).startsWith('LINKFAIL#ALL#') ? 100 : 10,
            );
          }
        },
      ),
      { numRuns: 40 },
    );
  });
});
