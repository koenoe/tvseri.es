import { AUTH_EDGE_KEY_HEADER as EDGE_KEY_HEADER } from '@tvseri.es/constants';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { CONNECTION_IP_HEADER, sendSourceFor } from './sendLimits';

const SEED = { seed: 20261130 };
const KEY = 'edge-key-for-tests';

const request = (headers: Readonly<Record<string, string | undefined>>) =>
  new Request('https://auth.example.com/code/authorize', {
    headers: Object.fromEntries(
      Object.entries(headers).filter(
        (entry): entry is [string, string] => entry[1] !== undefined,
      ),
    ),
  });

/** One IPv6 address: its eight groups, and one of its many spellings */
const ipv6Arb = fc
  .record({
    groups: fc.array(
      fc.oneof(
        { arbitrary: fc.constant(0), weight: 2 },
        fc.integer({ max: 0xffff, min: 0 }),
      ),
      { maxLength: 8, minLength: 8 },
    ),
    // which run of zero groups `::` stands for, if any
    run: fc.nat(),
    style: fc.array(
      fc.record({ pad: fc.integer({ max: 4, min: 0 }), upper: fc.boolean() }),
      { maxLength: 8, minLength: 8 },
    ),
  })
  .map(({ groups, run, style }) => {
    const written = groups.map((group, i) => {
      const hex = group.toString(16).padStart(style[i]?.pad ?? 0, '0');
      return style[i]?.upper ? hex.toUpperCase() : hex;
    });
    // every run of consecutive zero groups, as [start, end)
    const runs: Array<[number, number]> = [];
    groups.forEach((group, i) => {
      if (group !== 0) {
        return;
      }
      const last = runs.at(-1);
      if (last && last[1] === i) {
        last[1] = i + 1;
      } else {
        runs.push([i, i + 1]);
      }
    });
    const chosen = runs.length > 0 ? runs[run % (runs.length + 1)] : undefined;
    const spelling = chosen
      ? `${written.slice(0, chosen[0]).join(':')}::${written.slice(chosen[1]).join(':')}`
      : written.join(':');
    return { groups, spelling };
  });

/** The /64 written out: the oracle, from the groups, not from a spelling */
const prefixOf = (groups: ReadonlyArray<number>) =>
  groups
    .slice(0, 4)
    .map((group) => group.toString(16).padStart(4, '0'))
    .join(':');

const ipv4Arb = fc.ipV4();

describe('sendSourceFor: properties (auth-27, auth-28)', () => {
  const source = sendSourceFor(KEY);
  const connection = (ip: string) =>
    source(request({ [CONNECTION_IP_HEADER]: ip }));

  it('maps every spelling of an IPv6 address to its /64, written out', () => {
    fc.assert(
      fc.property(
        ipv6Arb,
        fc.integer({ max: 65535, min: 1 }),
        ({ groups, spelling }, port) => {
          expect(connection(spelling)).toBe(`connection:${prefixOf(groups)}`);
          // the viewer address CloudFront states, with the edge key
          expect(
            source(
              request({
                'cloudfront-viewer-address': `${spelling}:${port}`,
                [EDGE_KEY_HEADER]: KEY,
              }),
            ),
          ).toBe(prefixOf(groups));
        },
      ),
      { ...SEED, numRuns: 500 },
    );
  });

  it('counts addresses that share their first 64 bits as one network', () => {
    fc.assert(
      fc.property(ipv6Arb, ipv6Arb, (a, b) => {
        const sameNetwork = [...a.groups.slice(0, 4), ...b.groups.slice(4)];
        const spelled = sameNetwork
          .map((group) => group.toString(16))
          .join(':');
        expect(connection(spelled)).toBe(connection(a.spelling));
      }),
      { ...SEED, numRuns: 300 },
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
      // more than eight around a `::`
      fc
        .array(groupArb, { maxLength: 10, minLength: 9 })
        .map((g) => `${g.slice(0, 4).join(':')}::${g.slice(4).join(':')}`),
    );
    fc.assert(
      fc.property(malformed, (ip) => {
        expect(connection(ip)).toBeUndefined();
      }),
      { ...SEED, numRuns: 300 },
    );
  });

  it('keeps an IPv4 address as it is', () => {
    fc.assert(
      fc.property(ipv4Arb, (ip) => {
        expect(connection(ip)).toBe(`connection:${ip}`);
      }),
      { ...SEED, numRuns: 200 },
    );
  });

  it('trusts the stated viewer address only with the configured edge key; anything else counts by connection or not at all', () => {
    const keyArb = fc.oneof(
      fc.constantFrom(KEY, `${KEY}x`, KEY.slice(1), '', 'wrong'),
      fc.string(),
      fc.constant(undefined),
    );
    const addressArb = fc.option(
      fc.oneof(
        ipv4Arb,
        ipv6Arb.map(({ spelling }) => spelling),
      ),
      { nil: undefined },
    );
    fc.assert(
      fc.property(
        fc.constantFrom(KEY, ''),
        keyArb,
        addressArb,
        fc.integer({ max: 65535, min: 1 }),
        addressArb,
        (configured, given, viewer, port, connectionIp) => {
          const result = sendSourceFor(configured)(
            request({
              'cloudfront-viewer-address': viewer
                ? `${viewer}:${port}`
                : undefined,
              [CONNECTION_IP_HEADER]: connectionIp,
              [EDGE_KEY_HEADER]: given,
            }),
          );
          const trusted = configured !== '' && given === configured;
          const viewerNetwork = viewer
            ? source(request({ [CONNECTION_IP_HEADER]: viewer }))?.slice(
                'connection:'.length,
              )
            : undefined;
          const byConnection = connectionIp
            ? source(request({ [CONNECTION_IP_HEADER]: connectionIp }))
            : undefined;

          if (trusted && viewerNetwork) {
            expect(result).toBe(viewerNetwork);
          } else {
            // never a stated address, never one shared bucket
            expect(result).toBe(byConnection);
          }
        },
      ),
      { ...SEED, numRuns: 500 },
    );
  });
});
