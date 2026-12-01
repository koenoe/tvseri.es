import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { sourceFiles } from '@/test/sourceFiles';

import { CARD_SURFACE } from './cardStyles';

const SRC = path.resolve(import.meta.dirname, '../../..');
const MODULE = path.join(import.meta.dirname, 'cardStyles.ts');

/** A string literal holding the card's fill and its 0.06 ring: a copy of `CARD_SURFACE` */
const RAW_CARD =
  /(['"`])(?:(?!\1).)*(?:bg-white\/4\b(?:(?!\1).)*inset_0_0_0_1px_rgb\(255_255_255\/0\.06\)|inset_0_0_0_1px_rgb\(255_255_255\/0\.06\)(?:(?!\1).)*bg-white\/4\b)(?:(?!\1).)*\1/;

describe('the card surface', () => {
  it('is the 16px radius, the 4% fill and the 0.06 inset ring', () => {
    expect(CARD_SURFACE).toBe(
      'rounded-16 bg-white/4 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]',
    );
  });

  it('is written once: no other file spells the fill and ring out', () => {
    const copies = sourceFiles(SRC)
      .filter((file) => file !== MODULE)
      .filter((file) => RAW_CARD.test(readFileSync(file, 'utf8')))
      .map((file) => path.relative(SRC, file));
    expect(copies).toEqual([]);
  });
});
