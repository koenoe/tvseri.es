import type { WatchProvider } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { foldPlan, isChannel, yourService } from './yourService';

fc.configureGlobal({ numRuns: 400, seed: 20261130 });

const NAMES = [
  'Netflix',
  'Netflix Standard with Ads',
  'Disney Plus',
  'Apple TV Amazon Channel',
  'BBC iPlayer',
  'Paramount Plus Apple TV Channel',
  'Amazon Prime Video',
];

const provider: fc.Arbitrary<WatchProvider> = fc
  .record({
    id: fc.integer({ max: 8, min: 1 }),
    name: fc.constantFrom(...NAMES),
  })
  .map(({ id, name }) => ({ id, logo: '', logoPath: '/l.png', name }));

const same = (
  a: Pick<WatchProvider, 'id' | 'name'>,
  b: Pick<WatchProvider, 'id' | 'name'>,
) =>
  a.id === b.id ||
  foldPlan(a.name).toLowerCase() === foldPlan(b.name).toLowerCase();

describe('yourService (marking-45)', () => {
  it('is the first of your services, in your order, that streams the show, never a channel, else none', () => {
    fc.assert(
      fc.property(
        fc.array(provider, { maxLength: 5 }),
        fc.option(fc.array(provider, { maxLength: 4 }), { nil: undefined }),
        (stream, services) => {
          const found = yourService(stream, services);
          const streaming = stream.filter((each) => !isChannel(each.name));
          const first = (services ?? []).find((service) =>
            streaming.some((each) => same(each, service)),
          );
          if (!first) {
            // never the show's first service when none of yours streams it
            expect(found).toBeNull();
            return;
          }
          expect(found).not.toBeNull();
          expect(stream).toContain(found);
          expect(isChannel(found!.name)).toBe(false);
          expect(found).toBe(streaming.find((each) => same(each, first)));
        },
      ),
    );
  });
});
