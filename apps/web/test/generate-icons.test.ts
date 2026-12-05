import { readFileSync } from 'node:fs';

import { expect, it } from 'vitest';

import { render, target } from '../scripts/generate-icons.mjs';

// glyphs.tsx is generated: a hand edit, or an SVG changed without re-running
// `node apps/web/scripts/generate-icons.mjs`, fails here.
it('glyphs.tsx is what the icon generator writes', () => {
  expect(render()).toBe(readFileSync(target, 'utf8'));
});
