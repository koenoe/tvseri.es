import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));

const pagesUnder = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) {
      return entry.name.startsWith('@') || entry.name.startsWith('_')
        ? []
        : pagesUnder(join(dir, entry.name));
    }
    return entry.name === 'page.tsx' ? [relative(here, dir)] : [];
  });

// A slot with no entry for a page keeps what it showed on the page before
// during a client navigation: the overview's sidebar blocks on a sub-page
describe.each(['@aside', '@tail'])('the profile’s %s slot', (slot) => {
  it.each(pagesUnder(here))('has an entry for /%s', (route) => {
    expect(existsSync(join(here, slot, route, 'page.tsx'))).toBe(true);
  });
});
