import { describe, expect, it } from 'vitest';

import {
  HEAD_TITLE,
  WELCOME_POSTER_GRID,
  welcomeGridLine,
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

describe('welcomeGridLine', () => {
  it('centres the line from the width where the set is centred', () => {
    // 3 tiles: a full row at 2 and 3 columns, short (centred) from md
    expect(welcomeGridLine(3)).toBe('md:text-center');
    expect(welcomeGridLine(2)).toBe('min-[380px]:text-center');
    expect(welcomeGridLine(1)).toBe('text-center');
    expect(welcomeGridLine(5)).toBe('lg:text-center');
  });

  it('centres it exactly where welcomePosterGrid centres the set', () => {
    for (let count = 1; count <= 8; count++) {
      const line = welcomeGridLine(count);
      const grid = welcomePosterGrid(count);
      for (const { cols, prefix } of WIDTHS) {
        const centred = count < cols;
        // a bracket in the tracks, not in the width's own `min-[380px]:`
        const shortTracks = columnsAt(grid, prefix).some((token) =>
          token.slice(prefix.length).includes('['),
        );
        expect(shortTracks, `${count} at ${cols}`).toBe(centred);
        const fromPrefix = line.replace('text-center', '');
        const order: ReadonlyArray<string> = WIDTHS.map(
          (width) => width.prefix,
        );
        expect(
          line !== '' && order.indexOf(fromPrefix) <= order.indexOf(prefix),
          `${count} at ${cols}`,
        ).toBe(centred);
      }
    }
  });

  it('leaves a set that fills the first row at the start', () => {
    expect(welcomeGridLine(6)).toBe('');
    expect(welcomeGridLine(14)).toBe('');
  });
});
