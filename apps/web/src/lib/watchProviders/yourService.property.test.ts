import type { WatchProvider } from '@tvseri.es/schemas';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { yourService } from './yourService';

fc.configureGlobal({ numRuns: 400, seed: 20261130 });

/**
 * Provider names as TMDB spells them, each with the service it is (an ads
 * plan is its service) or null for a channel, which is never one of yours.
 * A literal table: the oracle doesn't use the code's own folding.
 */
const NAMES: Readonly<Record<string, string | null>> = {
  'Amazon Prime Video': 'amazon prime video',
  'Apple TV Amazon Channel': null,
  'BBC iPlayer': 'bbc iplayer',
  'Disney Plus': 'disney plus',
  'Disney Plus with ads': 'disney plus',
  Netflix: 'netflix',
  'Netflix basic with Ads': 'netflix',
  'Netflix Standard with Ads': 'netflix',
  'Paramount Plus Apple TV Channel': null,
  'Paramount Plus Premium with Ads': 'paramount plus',
};

const provider: fc.Arbitrary<WatchProvider> = fc
  .record({
    id: fc.integer({ max: 8, min: 1 }),
    name: fc.constantFrom(...Object.keys(NAMES)),
  })
  .map(({ id, name }) => ({ id, logo: '', logoPath: '/l.png', name }));

const serviceOf = (name: string) => NAMES[name] ?? null;

const same = (
  a: Pick<WatchProvider, 'id' | 'name'>,
  b: Pick<WatchProvider, 'id' | 'name'>,
) => a.id === b.id || serviceOf(a.name) === serviceOf(b.name);

describe('yourService (marking-45)', () => {
  it('is the first of your services, in your order, that streams the show, never a channel, else none', () => {
    fc.assert(
      fc.property(
        fc.array(provider, { maxLength: 5 }),
        fc.option(fc.array(provider, { maxLength: 4 }), { nil: undefined }),
        (stream, services) => {
          const found = yourService(stream, services);
          const streaming = stream.filter(
            (each) => serviceOf(each.name) !== null,
          );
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
          expect(serviceOf(found!.name)).not.toBeNull();
          expect(found).toBe(streaming.find((each) => same(each, first)));
        },
      ),
    );
  });
});
