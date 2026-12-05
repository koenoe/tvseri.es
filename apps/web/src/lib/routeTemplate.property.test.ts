import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { OTHER_ROUTE, ROUTE_TEMPLATES, toRouteTemplate } from './routeTemplate';

/**
 * Past bug 2f6ee33aa: a path no page matched was its own label, stored with
 * every metric, and a path can hold a username (`/u/avery/typo`).
 */

const RUNS = { numRuns: 300, seed: 20261205 } as const;

const LABELS = new Set<string>([...ROUTE_TEMPLATES, OTHER_ROUTE]);

/** Words a person or a scanner could put in a path */
const wordArb = fc.stringMatching(/^[a-z0-9-]{1,12}$/);

/** A real page's path: the template with its params filled in */
const pageArb = fc.constantFrom(...ROUTE_TEMPLATES).chain((template) =>
  fc
    .tuple(
      ...template
        .split('/')
        .filter(Boolean)
        .map((part) => {
          if (part === '[id]' || part === '[year]') {
            return fc.nat({ max: 99_999 }).map(String);
          }
          if (part.startsWith('[[...')) {
            return fc
              .array(wordArb, { maxLength: 2 })
              .map((parts) => parts.join('/'));
          }
          return part.startsWith('[') ? wordArb : fc.constant(part);
        }),
    )
    .map((parts) => ({
      path: `/${parts.filter(Boolean).join('/')}`,
      template,
    })),
);

describe('toRouteTemplate (properties)', () => {
  it('metrics-3: a metric’s route label is a page template or (other), never the path or anything in it', () => {
    fc.assert(
      fc.property(fc.array(wordArb, { maxLength: 5 }), (parts) => {
        expect(LABELS.has(toRouteTemplate(`/${parts.join('/')}`))).toBe(true);
      }),
      RUNS,
    );
  });

  it('metrics-3: a page’s own path is labelled with its template', () => {
    fc.assert(
      fc.property(pageArb, ({ path, template }) => {
        expect(toRouteTemplate(path)).toBe(template);
      }),
      RUNS,
    );
  });
});
