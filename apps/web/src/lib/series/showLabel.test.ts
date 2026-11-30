import { describe, expect, it } from 'vitest';

import { showLabelOf } from './showLabelOf';

describe('showLabelOf: a show named where titles can clash', () => {
  it('is the title and its year: Task (2025)', () => {
    expect(showLabelOf({ releaseYear: '2025', title: 'Task' })).toBe(
      'Task (2025)',
    );
  });

  it('the title alone without a year, and "this series" without a series', () => {
    expect(showLabelOf({ releaseYear: '', title: 'Task' })).toBe('Task');
    expect(showLabelOf(null)).toBe('this series');
  });
});
