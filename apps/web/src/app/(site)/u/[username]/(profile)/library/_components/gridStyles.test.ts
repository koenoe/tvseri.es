import { describe, expect, it } from 'vitest';

import { LIBRARY_GRID } from './gridStyles';

describe('LIBRARY_GRID', () => {
  it('lays a phone’s shelf out three tiles a row', () => {
    const columns = LIBRARY_GRID.split(' ').filter((name) =>
      name.includes('grid-cols-'),
    );
    // the one column count without a breakpoint is the phone's
    expect(columns.filter((name) => !name.includes(':'))).toEqual([
      'grid-cols-3',
    ]);
  });
});
