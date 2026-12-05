import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { toRouteLabel } from './metrics';

/**
 * Past bug 876e65b01: a regex dropped `{…}` up to the first `}`, so a
 * constraint with a quantifier (`:id{[0-9]{1,10}}`) left `}` in the label
 * (`/person/:id}`), and the dashboard grouped that route apart.
 */

fc.configureGlobal({ seed: 20261205 });

/** A constraint's regex body, braces nested and balanced, as Hono takes it */
const constraintBody: fc.Arbitrary<string> = fc.letrec((tie) => ({
  body: fc
    .array(
      fc.oneof(
        { depthSize: 'small', withCrossShrink: true },
        fc.constantFrom('[0-9]', '[a-z-]', '+', '*', '\\d', '.', '|', 'a'),
        fc.constantFrom('{1,10}', '{2}', '{0,3}'),
        tie('body').map((inner) => `(${inner})`),
        tie('body').map((inner) => `{${inner}}`),
      ),
      { maxLength: 4 },
    )
    .map((parts) => parts.join('')),
})).body;

const segmentArb = fc.oneof(
  fc.constantFrom('series', 'person', 'u', 'me', 'watched').map((name) => ({
    label: name,
    path: name,
  })),
  fc
    .tuple(
      fc.constantFrom('id', 'season', 'username'),
      fc.option(constraintBody),
    )
    .map(([name, constraint]) => ({
      label: `:${name}`,
      path: constraint === null ? `:${name}` : `:${name}{${constraint}}`,
    })),
);

describe('toRouteLabel (properties)', () => {
  it('metrics-2: an API route’s label is its plain pattern: every constraint gone, however its braces nest, and nothing else', () => {
    fc.assert(
      fc.property(fc.array(segmentArb, { maxLength: 5 }), (segments) => {
        const routePath = `/${segments.map(({ path }) => path).join('/')}`;
        const label = toRouteLabel(routePath);
        expect(label).toBe(`/${segments.map(({ label }) => label).join('/')}`);
        expect(label).not.toMatch(/[{}]/);
      }),
      { numRuns: 300 },
    );
  });
});
