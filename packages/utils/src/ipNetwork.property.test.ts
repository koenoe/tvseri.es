import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { ipNetwork } from './ipNetwork';

const SEED = { seed: 20261130 };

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

/** The oracle, from the hextets rather than from a spelling */
const expectedNetwork = (hextets: ReadonlyArray<number>) =>
  hextets.slice(0, 5).every((hextet) => hextet === 0) && hextets[5] === 0xffff
    ? [hextets[6] ?? 0, hextets[7] ?? 0]
        .flatMap((hextet) => [hextet >> 8, hextet & 0xff])
        .join('.')
    : `${hextets
        .slice(0, 3)
        .map((hextet) => hextet.toString(16))
        .join(':')}::/48`;

describe('ipNetwork (property)', () => {
  it('groups any IPv6 address by its /48, however it is written, and a mapped one as its IPv4', () => {
    fc.assert(
      fc.property(
        addressArb.chain((hextets) =>
          fc.tuple(fc.constant(hextets), writeArb(hextets)),
        ),
        ([hextets, written]) => {
          expect(ipNetwork(written)).toBe(expectedNetwork(hextets));
        },
      ),
      { ...SEED, numRuns: 500 },
    );
  });

  it('counts addresses that share their first 48 bits as one network', () => {
    fc.assert(
      fc.property(addressArb, addressArb, (a, b) => {
        const same = [...a.slice(0, 3), ...b.slice(3)];
        // Unless that makes it an IPv4-mapped address
        fc.pre(!(same.slice(0, 5).every((h) => h === 0) && same[5] === 0xffff));
        fc.pre(!(a.slice(0, 5).every((h) => h === 0) && a[5] === 0xffff));
        const spell = (hextets: ReadonlyArray<number>) =>
          hextets.map((hextet) => hextet.toString(16)).join(':');
        expect(ipNetwork(spell(same))).toBe(ipNetwork(spell(a)));
      }),
      { ...SEED, numRuns: 300 },
    );
  });

  it('keeps every IPv4 address on its own', () => {
    fc.assert(
      fc.property(fc.ipV4(), (address) => {
        expect(ipNetwork(address)).toBe(address);
      }),
      { ...SEED, numRuns: 200 },
    );
  });

  it('has no network for a malformed IPv6 address', () => {
    const groupArb = fc
      .integer({ max: 0xffff, min: 0 })
      .map((g) => g.toString(16));
    const malformed = fc.oneof(
      // two `::`
      fc
        .array(groupArb, { maxLength: 6, minLength: 3 })
        .map(([a, b, ...rest]) => `${a}::${b}::${rest.join(':')}`),
      // more than eight groups
      fc
        .array(groupArb, { maxLength: 12, minLength: 9 })
        .map((g) => g.join(':')),
      // fewer than eight without `::`
      fc
        .array(groupArb, { maxLength: 7, minLength: 2 })
        .map((g) => g.join(':')),
      // eight or more around a `::`
      fc
        .array(groupArb, { maxLength: 10, minLength: 8 })
        .map((g) => `${g.slice(0, 4).join(':')}::${g.slice(4).join(':')}`),
    );
    fc.assert(
      fc.property(malformed, (ip) => {
        expect(ipNetwork(ip)).toBeUndefined();
      }),
      { ...SEED, numRuns: 300 },
    );
  });
});
