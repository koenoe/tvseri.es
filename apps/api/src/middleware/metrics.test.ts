import { describe, expect, it } from 'vitest';

import { toRouteLabel } from './metrics';

describe('toRouteLabel', () => {
  it.each([
    ['/series/:id{[0-9]+}', '/series/:id'],
    // A quantifier nests braces: the label once kept the outer one (`/person/:id}`)
    ['/person/:id{[0-9]{1,10}}', '/person/:id'],
    [
      '/person/:id{[0-9]{1,10}}/family-and-awards',
      '/person/:id/family-and-awards',
    ],
    [
      '/series/:id{[0-9]+}/season/:season{[0-9]+}/episode/:episode{[0-9]+}',
      '/series/:id/season/:season/episode/:episode',
    ],
    ['/genres', '/genres'],
  ])('labels %s as %s', (routePath, label) => {
    expect(toRouteLabel(routePath)).toBe(label);
  });
});
