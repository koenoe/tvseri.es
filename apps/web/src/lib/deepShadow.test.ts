import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const SRC = path.resolve(import.meta.dirname, '..');

function sources(dir: string): ReadonlyArray<string> {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return sources(file);
    }
    return /\.(?:tsx?|css)$/.test(entry.name) ? [file] : [];
  });
}

/** The deep poster shadow's numbers, in any spelling: `0 10px 24px -8px`, `0_10px_24px_-8px` */
const DEEP_SHADOW = /10px[\s_]+24px[\s_]+-8px/;

describe('the deep poster shadow', () => {
  it('is written once, as --shadow-tile-deep, and used by name everywhere else', () => {
    const copies = sources(SRC)
      .filter((file) => !file.endsWith('deepShadow.test.ts'))
      .filter((file) => DEEP_SHADOW.test(readFileSync(file, 'utf8')))
      .map((file) => path.relative(SRC, file));
    expect(copies).toEqual(['app/globals.css']);
  });
});
