import { describe, expect, it } from 'vitest';

import {
  HEAD_TITLE,
  HEAD_TITLE_GHOST,
  HEAD_TITLE_GHOST_BAR,
  WELCOME_POSTER_GRID,
  welcomePosterGrid,
} from './layout';

/** md to lg, under the 802px a two-line title's one row of services needs */
const SHORT_TABLET = 'md:max-lg:[@media(max-height:801px)]:';

describe('a step title on a short tablet window', () => {
  // At 768 the 56px title (708px) wraps in the 704px column: its second
  // line put the services card under Skip at 768x700
  it('takes the phone display size, one line, from md to lg under 802px tall', () => {
    expect(HEAD_TITLE.split(' ')).toContain(`${SHORT_TABLET}text-[40px]/12`);
  });

  it('gives its ghost the same one-line box', () => {
    expect(HEAD_TITLE_GHOST.split(' ')).toEqual(
      expect.arrayContaining(['h-12', 'md:h-16', `${SHORT_TABLET}h-12`]),
    );
    expect(HEAD_TITLE_GHOST_BAR.split(' ')).toEqual(
      expect.arrayContaining(['h-8', 'md:h-11', `${SHORT_TABLET}h-8`]),
    );
  });

  it('leaves lg and taller windows at the display size', () => {
    const heightRules = HEAD_TITLE.split(' ').filter((token) =>
      token.includes('height'),
    );
    expect(heightRules).toEqual([`${SHORT_TABLET}text-[40px]/12`]);
  });
});

/** Each width's columns, as `WELCOME_POSTER_GRID` sets them */
const WIDTHS = [
  { cols: 2, gaps: 3, prefix: '' },
  { cols: 3, gaps: 6, prefix: 'min-[380px]:' },
  { cols: 4, gaps: 15, prefix: 'md:' },
  { cols: 6, gaps: 25, prefix: 'lg:' },
] as const;

/** The one `grid-cols-*` token that holds at a width (no other variant) */
function columnsAt(className: string, prefix: string): ReadonlyArray<string> {
  return className
    .split(' ')
    .filter(
      (token) =>
        token.startsWith(`${prefix}grid-cols-`) &&
        !token.slice(prefix.length).includes(':'),
    );
}

describe('welcomePosterGrid', () => {
  it('centres a 3-tile set where it is shorter than the row, a tile one column wide', () => {
    const className = welcomePosterGrid(3);
    expect(className.split(' ')).toContain('justify-center');
    expect(columnsAt(className, '')).toEqual(['grid-cols-2']);
    expect(columnsAt(className, 'min-[380px]:')).toEqual([
      'min-[380px]:grid-cols-3',
    ]);
    expect(columnsAt(className, 'md:')).toEqual([
      'md:grid-cols-[repeat(3,calc((100%-var(--spacing)*15)/4))]',
    ]);
    expect(columnsAt(className, 'lg:')).toEqual([
      'lg:grid-cols-[repeat(3,calc((100%-var(--spacing)*25)/6))]',
    ]);
  });

  it('leaves a set that fills the first row as the grid lays it', () => {
    expect(welcomePosterGrid(6)).toBe(WELCOME_POSTER_GRID);
    expect(welcomePosterGrid(14)).toBe(WELCOME_POSTER_GRID);
  });

  it('leaves a short set with a page still to come as the grid lays it', () => {
    expect(welcomePosterGrid(3, true)).toBe(WELCOME_POSTER_GRID);
  });

  it('leaves an empty grid as it is', () => {
    expect(welcomePosterGrid(0)).toBe(WELCOME_POSTER_GRID);
  });

  it('gives every width min(count, columns) tracks of one column each', () => {
    for (let count = 1; count <= 8; count++) {
      const className = welcomePosterGrid(count);
      for (const { cols, gaps, prefix } of WIDTHS) {
        const track = `calc((100%-var(--spacing)*${gaps})/${cols})`;
        const expected =
          count >= cols
            ? `${prefix}grid-cols-${cols}`
            : count === 1
              ? `${prefix}grid-cols-[${track}]`
              : `${prefix}grid-cols-[repeat(${count},${track})]`;
        expect(columnsAt(className, prefix), `${count} at ${cols}`).toEqual([
          expected,
        ]);
      }
    }
  });
});
