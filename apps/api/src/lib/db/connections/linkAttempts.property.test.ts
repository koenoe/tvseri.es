import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { db } from '../../../../test/db';
import { addressGroup, reserveLinkAttempt } from './linkAttempts';

fc.configureGlobal({ seed: 20261130 });

const hextetArb = fc.oneof(
  { arbitrary: fc.constant(0), weight: 2 },
  { arbitrary: fc.integer({ max: 0xffff, min: 0 }), weight: 3 },
);
/** Any address, and often an IPv4-mapped one or one a hextet short of it */
const addressArb = fc.oneof(
  fc.array(hextetArb, { maxLength: 8, minLength: 8 }),
  fc
    .tuple(
      fc.array(hextetArb, { maxLength: 2, minLength: 2 }),
      fc.nat({ max: 5 }),
      fc.constantFrom(0, 0xffff, 0xfffe),
    )
    .map(([tail, at, odd]) => {
      const hextets = [0, 0, 0, 0, 0, 0xffff, ...tail];
      // One hextet off the mapped prefix: an ordinary IPv6 address
      if (odd !== 0) {
        hextets[at] = at === 5 ? odd : 1;
      }
      return hextets;
    }),
);

/** One way to write the eight hextets: case, leading zeros, a `::`, a dotted tail */
const writeArb = (hextets: ReadonlyArray<number>) =>
  fc
    .record({
      dotted: fc.boolean(),
      pad: fc.boolean(),
      squeeze: fc.nat({ max: 7 }),
      upper: fc.boolean(),
    })
    .map(({ dotted, pad, squeeze, upper }) => {
      const words = hextets.map((hextet) => {
        const hex = hextet.toString(16);
        return pad ? hex.padStart(4, '0') : hex;
      });
      const tail = dotted
        ? [
            [hextets[6] ?? 0, hextets[7] ?? 0]
              .flatMap((hextet) => [hextet >> 8, hextet & 0xff])
              .join('.'),
          ]
        : [];
      const head = dotted ? words.slice(0, 6) : words;
      // `::` for the run of zero hextets that starts at `squeeze`, if any
      let from = squeeze;
      while (from < head.length && hextets[from] !== 0) {
        from += 1;
      }
      let to = from;
      while (to < head.length && hextets[to] === 0) {
        to += 1;
      }
      const written =
        from < head.length
          ? `${head.slice(0, from).join(':')}::${[...head.slice(to), ...tail].join(':')}`
          : [...head, ...tail].join(':');
      return upper ? written.toUpperCase() : written;
    });

const expectedGroup = (hextets: ReadonlyArray<number>) =>
  hextets.slice(0, 5).every((hextet) => hextet === 0) && hextets[5] === 0xffff
    ? [hextets[6] ?? 0, hextets[7] ?? 0]
        .flatMap((hextet) => [hextet >> 8, hextet & 0xff])
        .join('.')
    : `${hextets
        .slice(0, 4)
        .map((hextet) => hextet.toString(16))
        .join(':')}::/64`;

describe('addressGroup (property)', () => {
  it('groups any IPv6 address by its /64, however it is written, and a mapped one as its IPv4', () => {
    fc.assert(
      fc.property(
        addressArb.chain((hextets) =>
          fc.tuple(fc.constant(hextets), writeArb(hextets)),
        ),
        ([hextets, written]) => {
          expect(addressGroup(written)).toBe(expectedGroup(hextets));
        },
      ),
      { numRuns: 500 },
    );
  });

  it('keeps every IPv4 address on its own', () => {
    fc.assert(
      fc.property(fc.ipV4(), (address) => {
        expect(addressGroup(address)).toBe(address);
      }),
      { numRuns: 200 },
    );
  });
});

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
