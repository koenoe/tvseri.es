import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { expect, it } from 'vitest';

import {
  iosCatalog,
  render,
  renderIos,
  target,
} from '../scripts/generate-icons.mjs';

const root = path.resolve(import.meta.dirname, '../../..');

// glyphs.tsx is generated: a hand edit, or an SVG changed without re-running
// `node apps/web/scripts/generate-icons.mjs`, fails here.
it('glyphs.tsx is what the icon generator writes', () => {
  expect(render()).toBe(readFileSync(target, 'utf8'));
});

// The iOS app draws the same set: its images and their Swift names follow
// the SVGs, so a drawing changed for the web changes in the app too.
it("the iOS app's glyphs are what the icon generator writes", () => {
  const files = renderIos();
  for (const [file, content] of files) {
    expect(readFileSync(path.join(root, file), 'utf8'), file).toBe(content);
  }
  const committed = readdirSync(iosCatalog, {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path.relative(root, path.join(entry.parentPath, entry.name)),
    );
  expect(committed.sort()).toEqual(
    [...files.keys()].filter((file) => file.includes('/Glyphs/')).sort(),
  );
});
