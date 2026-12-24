import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { ROW_IMAGE_SIZES, ROW_TILES } from './rowLayout';

/** A row utility's class list in row.css */
function rowUtility(name: string): string {
  const css = readFileSync(new URL('./row.css', import.meta.url), 'utf8');
  const body = css.split(`@utility ${name} {`)[1] ?? '';
  return body.slice(0, body.indexOf('}'));
}

describe('a row with a lead', () => {
  it('holds the lead’s own width in the first ghost slot, a tile’s in any other row', () => {
    expect(rowUtility(ROW_TILES.ticket)).toContain(
      // 16:9 above the foot, as high as the 2:3 posters; the next one peeks
      '[--row-lead:min(calc(var(--row-tile)*8/3),calc(100cqw_-_var(--row-start)_-_40px))]',
    );
    expect(rowUtility('row-ghost-slot')).toContain(
      'first:w-[var(--row-lead,var(--row-tile))]',
    );
  });
});

const GUTTER = 32;
const PHONES = [360, 390, 430] as const;

/** The width the last (phone) entry of a `sizes` list asks for at `viewport` */
function phoneSize(sizes: string, viewport: number): number {
  const last = sizes.split(',').at(-1)?.trim() ?? '';
  const expression = last
    .replace(/^calc/, '')
    .replaceAll('100vw', String(viewport))
    .replaceAll('px', '');
  if (!/^[\d\s.()*/+-]+$/.test(expression)) {
    throw new Error(`not arithmetic: ${last}`);
  }
  return Number(new Function(`return ${expression}`)());
}

/** A row tile below 640px: the gutter it starts from, two cards and 45% of the next, 12px apart */
const phoneTile = (viewport: number) => (viewport - GUTTER - 2 * 12) / 2.45;

describe('ROW_IMAGE_SIZES on a phone', () => {
  it('asks for the poster row’s fixed 140px tile', () => {
    expect(rowUtility(ROW_TILES.poster)).toContain(
      '@max-[639px]:[--row-tile:140px]',
    );
    for (const viewport of PHONES) {
      expect(phoneSize(ROW_IMAGE_SIZES.poster, viewport)).toBe(140);
    }
  });

  it('asks for the ticket’s fixed 168px poster', () => {
    expect(rowUtility(ROW_TILES.ticket)).toContain('[--row-tile:168px]');
    for (const viewport of PHONES) {
      expect(phoneSize(ROW_IMAGE_SIZES.ticket, viewport)).toBe(168);
    }
  });

  it('asks for the picture tile at its widest: the row less 40px reaches 340 on most phones', () => {
    expect(rowUtility(ROW_TILES.picture)).toContain(
      '[--row-tile:min(calc(100cqw_-_var(--row-start)_-_40px),340px)]',
    );
    for (const viewport of PHONES) {
      expect(phoneSize(ROW_IMAGE_SIZES.picture, viewport)).toBe(340);
    }
  });

  it('asks for the ranked poster: 72% of a tile after the 32px gutter', () => {
    for (const viewport of PHONES) {
      expect(phoneSize(ROW_IMAGE_SIZES.ranked, viewport)).toBeCloseTo(
        phoneTile(viewport) * 0.72,
        0,
      );
    }
  });
});
